import { createHash } from 'node:crypto';
import * as argon2 from 'argon2';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../src/modules/auth/auth.service.js';

const user = {
  _id: 'mongo-user',
  publicId: 'usr_1',
  email: 'person@example.com',
  displayName: 'Person',
  roles: ['user'],
  permissions: [],
};
const tokenHash = (raw: string) => createHash('sha256').update(raw).digest('hex');

function build(
  overrides: { users?: unknown; sessions?: unknown; tokens?: unknown; mail?: unknown } = {},
) {
  const users = overrides.users ?? {};
  const sessions = overrides.sessions ?? {};
  const tokens = overrides.tokens ?? {};
  const mail = overrides.mail ?? { send: vi.fn() };
  return {
    service: new AuthService(
      users as never,
      sessions as never,
      tokens as never,
      {} as never,
      { signAsync: vi.fn(async () => 'access') } as never,
      mail as never,
      { append: vi.fn(async () => undefined) } as never,
    ),
    users,
    sessions,
    tokens,
    mail,
  };
}

describe('authentication lifecycle', () => {
  it('signs up, stores a one-time token, queues mail, and creates a session', async () => {
    const users = { create: vi.fn(async () => ({ ...user, passwordHash: 'hash' })) };
    const sessions = { create: vi.fn(async () => ({ publicId: 'ses_1' })) };
    const tokens = { create: vi.fn(async () => ({})) };
    const mail = { send: vi.fn(async () => undefined) };
    const { service } = build({ users, sessions, tokens, mail });
    await expect(
      service.signup({
        email: user.email,
        password: 'correct horse battery staple',
        name: user.displayName,
        acceptTerms: true,
        turnstileToken: 'token',
      }),
    ).resolves.toMatchObject({ user: { id: 'usr_1' } });
    expect(tokens.create).toHaveBeenCalledOnce();
    expect(mail.send).toHaveBeenCalledOnce();
    expect(sessions.create).toHaveBeenCalledOnce();
  });

  it('logs in only after Argon2 verification', async () => {
    const passwordHash = await argon2.hash('correct horse battery staple', {
      type: argon2.argon2id,
    });
    const users = {
      findOne: vi.fn(() => ({ select: () => ({ exec: async () => ({ ...user, passwordHash }) }) })),
    };
    const sessions = { create: vi.fn(async () => ({ publicId: 'ses_1' })) };
    const { service } = build({ users, sessions });
    await expect(
      service.login({ email: user.email, password: 'correct horse battery staple' }),
    ).resolves.toMatchObject({ access: 'access' });
    await expect(
      service.login({ email: user.email, password: 'wrong password value' }),
    ).rejects.toThrow('Invalid credentials');
  });

  it('rotates refresh tokens and retains the used hash for replay detection', async () => {
    const raw = 'old-refresh';
    const session = {
      publicId: 'ses_1',
      userId: user._id,
      familyId: 'family',
      refreshHash: tokenHash(raw),
      previousRefreshHashes: [],
      version: 0,
      save: vi.fn(async () => undefined),
    };
    const sessions = { findOne: vi.fn(() => ({ select: () => ({ exec: async () => session }) })) };
    const users = { findById: vi.fn(() => ({ exec: async () => user })) };
    const { service } = build({ users, sessions });
    const result = await service.refresh(raw);
    expect(result.refresh).not.toBe(raw);
    expect(session.previousRefreshHashes).toContain(tokenHash(raw));
    expect(session.version).toBe(1);
    expect(session.save).toHaveBeenCalledOnce();
  });

  it('revokes the token family when a rotated refresh token is replayed', async () => {
    const first = { select: () => ({ exec: async () => null }) };
    const second = { select: () => ({ lean: async () => ({ familyId: 'family' }) }) };
    const sessions = {
      findOne: vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(second),
      updateMany: vi.fn(async () => ({})),
    };
    const { service } = build({ sessions });
    await expect(service.refresh('replayed')).rejects.toThrow('Invalid refresh token');
    expect(sessions.updateMany).toHaveBeenCalledWith(
      { familyId: 'family', revokedAt: { $exists: false } },
      { $set: { revokedAt: expect.any(Date) } },
    );
  });

  it('supports logout and denies a revoked or expired session', async () => {
    const sessions = {
      updateOne: vi.fn(async () => ({})),
      findOne: vi.fn(() => ({ select: () => ({ lean: async () => null }) })),
    };
    const users = { findOne: vi.fn() };
    const { service } = build({ users, sessions });
    await service.revoke('usr_1', 'ses_1');
    expect(sessions.updateOne).toHaveBeenCalled();
    await expect(service.validateSession('usr_1', 'ses_1')).resolves.toBeNull();
    expect(users.findOne).not.toHaveBeenCalled();
  });

  it('consumes password-reset tokens once and revokes active sessions', async () => {
    const tokens = {
      findOneAndUpdate: vi.fn(() => ({ select: async () => ({ userId: user._id }) })),
    };
    const users = { updateOne: vi.fn(async () => ({})) };
    const sessions = { updateMany: vi.fn(async () => ({})) };
    const { service } = build({ users, sessions, tokens });
    await service.reset('one-time-token', 'a new correct horse battery staple');
    expect(users.updateOne).toHaveBeenCalled();
    expect(sessions.updateMany).toHaveBeenCalled();
  });
});
