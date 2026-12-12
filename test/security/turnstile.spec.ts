import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TurnstileService } from '../../src/modules/turnstile/turnstile.service.js';

const bootstrap = { get: vi.fn() };
const config = { get: vi.fn() };
const redis = { connect: vi.fn(), key: vi.fn(), client: { set: vi.fn() } };
const siteverify = vi.fn();
const valid = { success: true, hostname: 'web.example', action: 'signup' };

describe('Turnstile', () => {
  const service = new TurnstileService(bootstrap as never, config as never, redis as never);

  beforeEach(() => {
    vi.resetAllMocks();
    bootstrap.get.mockReturnValue('enabled');
    config.get.mockImplementation((key: string) =>
      key === 'TURNSTILE_SECRET_KEY' ? 'registered-test-fixture' : 'web.example',
    );
    redis.key.mockImplementation((scope, id) => `${scope}:${id}`);
    redis.client.set.mockResolvedValue('OK');
    siteverify.mockImplementation(async () => Response.json(valid));
    vi.stubGlobal('fetch', siteverify);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('checks hostname and action and records only a digest of a valid token', async () => {
    await expect(service.verify('token', 'signup', '127.0.0.1')).resolves.toBeUndefined();
    expect(siteverify.mock.calls[0]?.[1]).toMatchObject({
      method: 'POST',
      redirect: 'error',
      body: new URLSearchParams({
        secret: 'registered-test-fixture',
        response: 'token',
        remoteip: '127.0.0.1',
      }),
    });
    expect(redis.client.set).toHaveBeenCalledWith(
      expect.stringMatching(/^turnstile:[a-f0-9]{64}$/),
      '1',
      'EX',
      300,
      'NX',
    );
  });

  it.each([undefined, {}, '  ', 't'.repeat(2049)])(
    'rejects a missing or invalid token before calling Siteverify (%j)',
    async (token) => {
      await expect(service.verify(token, 'signup')).rejects.toMatchObject({ status: 403 });
      expect(siteverify).not.toHaveBeenCalled();
    },
  );

  it.each([
    { ...valid, action: 'login' },
    { ...valid, hostname: 'other.example' },
    { success: false, 'error-codes': ['timeout-or-duplicate'] },
  ])('rejects an invalid challenge without storing it (%j)', async (result) => {
    siteverify.mockResolvedValue(Response.json(result));
    await expect(service.verify('token', 'signup')).rejects.toMatchObject({ status: 403 });
    expect(redis.client.set).not.toHaveBeenCalled();
  });

  it('allows only one request even if Siteverify accepts the same token twice', async () => {
    redis.client.set.mockResolvedValueOnce('OK').mockResolvedValueOnce(null);
    const results = await Promise.allSettled([
      service.verify('token', 'signup'),
      service.verify('token', 'signup'),
    ]);
    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'rejected']);
  });

  it('fails closed on provider errors and invalid responses', async () => {
    siteverify
      .mockRejectedValueOnce(new Error('network timeout'))
      .mockResolvedValueOnce(Response.json(valid, { status: 502 }))
      .mockResolvedValueOnce(Response.json({ ...valid, success: 'true' }));
    for (let index = 0; index < 3; index += 1)
      await expect(service.verify('token', 'signup')).rejects.toMatchObject({ status: 503 });
    expect(redis.client.set).not.toHaveBeenCalled();
  });

  it('fails closed when the replay store is unavailable', async () => {
    redis.client.set.mockRejectedValue(new Error('Redis unavailable'));
    await expect(service.verify('token', 'signup')).rejects.toMatchObject({ status: 503 });
  });

  it('refuses to start with an example secret when Turnstile is enabled', async () => {
    config.get.mockImplementation((key: string) =>
      key === 'TURNSTILE_SECRET_KEY' ? '1x0000000000000000000000000000000AA' : 'web.example',
    );
    await expect(service.onApplicationBootstrap()).rejects.toThrow('TURNSTILE_SECRET_KEY');
  });

  it('skips validation when explicitly disabled', async () => {
    bootstrap.get.mockReturnValue('disabled');
    await expect(service.verify(undefined, 'signup')).resolves.toBeUndefined();
    expect(config.get).not.toHaveBeenCalled();
    expect(siteverify).not.toHaveBeenCalled();
  });
});
