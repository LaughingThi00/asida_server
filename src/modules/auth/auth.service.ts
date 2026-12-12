import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import type { Model, Types } from 'mongoose';
import * as argon2 from 'argon2';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { User, UserDocument } from '../users/user.schema.js';
import { Session, SessionDocument } from './session.schema.js';
import { AccountToken } from './account-token.schema.js';
import { OAuthAccount } from './oauth-account.schema.js';
import { LoginDto, SignupDto, UpdateProfileDto } from './auth.dto.js';
import { MailService } from '../mail/mail.service.js';
import { AuditService } from '../audit/audit.service.js';
@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private users: Model<UserDocument>,
    @InjectModel(Session.name) private sessions: Model<SessionDocument>,
    @InjectModel(AccountToken.name) private tokens: Model<AccountToken>,
    @InjectModel(OAuthAccount.name) private oauth: Model<OAuthAccount>,
    private jwt: JwtService,
    private mail: MailService,
    private audit: AuditService,
  ) {}
  async signup(dto: SignupDto) {
    try {
      const user = await this.users.create({
        email: dto.email,
        passwordHash: await argon2.hash(dto.password, { type: argon2.argon2id }),
        displayName: dto.name.trim(),
      });
      const token = await this.issueToken(user._id, 'email_verification', 24 * 3600_000);
      await this.mail.send({
        to: user.email,
        subject: 'Verify your email',
        text: `Verify: ${process.env.WEB_URL}/verify-email?token=${encodeURIComponent(token)}`,
      });
      return this.createSession(user);
    } catch (e: unknown) {
      if ((e as { code?: number }).code === 11000)
        throw new ConflictException('Email already registered');
      throw e;
    }
  }
  async login(dto: LoginDto) {
    const user = await this.users
      .findOne({ email: dto.email.toLowerCase() })
      .select('+passwordHash')
      .exec();
    if (!user || !(await argon2.verify(user.passwordHash, dto.password)))
      throw new UnauthorizedException('Invalid credentials');
    return this.createSession(user);
  }
  async refresh(raw: string) {
    const hash = this.hash(raw);
    const session = await this.sessions
      .findOne({ refreshHash: hash, revokedAt: { $exists: false }, expiresAt: { $gt: new Date() } })
      .select('+refreshHash +previousRefreshHashes')
      .exec();
    if (!session) {
      const reused = await this.sessions
        .findOne({ $or: [{ refreshHash: hash }, { previousRefreshHashes: hash }] })
        .select('familyId')
        .lean();
      if (reused)
        await this.sessions.updateMany(
          { familyId: reused.familyId, revokedAt: { $exists: false } },
          { $set: { revokedAt: new Date() } },
        );
      throw new UnauthorizedException('Invalid refresh token');
    }
    const user = await this.users.findById(session.userId).exec();
    if (!user) throw new UnauthorizedException();
    const refresh = randomBytes(48).toString('base64url');
    session.previousRefreshHashes = [
      ...(session.previousRefreshHashes ?? []),
      session.refreshHash,
    ].slice(-20);
    session.refreshHash = this.hash(refresh);
    session.version += 1;
    session.lastUsedAt = new Date();
    session.expiresAt = new Date(Date.now() + 30 * 24 * 3600_000);
    await session.save();
    return {
      access: await this.access(user, session.publicId),
      refresh,
      user: this.publicUser(user),
    };
  }
  async revoke(userPublicId: string, sessionId: string) {
    await this.sessions.updateOne({ publicId: sessionId }, { revokedAt: new Date() });
    await this.audit.append({
      actorId: userPublicId,
      action: 'session.logout',
      targetType: 'session',
      targetId: sessionId,
    });
  }
  async revokeOwned(userPublicId: string, sessionId: string) {
    const user = await this.users.findOne({ publicId: userPublicId }).lean();
    if (user) {
      await this.sessions.updateOne(
        { publicId: sessionId, userId: user._id },
        { $set: { revokedAt: new Date() } },
      );
      await this.audit.append({
        actorId: userPublicId,
        action: 'session.revoke',
        targetType: 'session',
        targetId: sessionId,
      });
    }
  }
  async revokeAll(userPublicId: string) {
    const user = await this.users.findOne({ publicId: userPublicId }).lean();
    if (user) {
      await this.sessions.updateMany(
        { userId: user._id, revokedAt: { $exists: false } },
        { $set: { revokedAt: new Date() } },
      );
      await this.audit.append({
        actorId: userPublicId,
        action: 'session.revoke_all',
        targetType: 'user',
        targetId: userPublicId,
      });
    }
  }
  async listSessions(userPublicId: string, currentSessionId?: string) {
    const user = await this.users.findOne({ publicId: userPublicId }).lean();
    if (!user) return [];
    const sessions = await this.sessions
      .find({ userId: user._id, revokedAt: { $exists: false } })
      .select('publicId createdAt lastUsedAt ip userAgent')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return sessions.map((session) => ({
      id: session.publicId,
      createdAt: session.createdAt,
      lastSeenAt: session.lastUsedAt ?? session.createdAt,
      current: session.publicId === currentSessionId,
      ...(session.userAgent ? { device: session.userAgent } : {}),
      ...(session.ip ? { location: session.ip } : {}),
    }));
  }
  async updateProfile(userPublicId: string, dto: UpdateProfileDto) {
    const displayName = (dto.name ?? dto.displayName)?.trim();
    if (!displayName) throw new ConflictException('Display name is required');
    const user = await this.users.findOneAndUpdate(
      { publicId: userPublicId, deletedAt: { $exists: false } },
      { $set: { displayName } },
      { returnDocument: 'after' },
    );
    if (!user) throw new UnauthorizedException();
    await this.audit.append({
      actorId: userPublicId,
      action: 'profile.update',
      targetType: 'user',
      targetId: userPublicId,
    });
    return this.publicUser(user);
  }
  async currentSession(userPublicId: string) {
    const user = await this.users.findOne({
      publicId: userPublicId,
      deletedAt: { $exists: false },
    });
    if (!user) throw new UnauthorizedException();
    return this.sessionView(this.publicUser(user));
  }
  sessionView(user: {
    id: string;
    email: string;
    name: string;
    roles?: string[];
    permissions?: string[];
  }) {
    const permissions = user.permissions ?? [];
    return {
      user: { id: user.id, email: user.email, name: user.name },
      isAdmin: (user.roles ?? []).includes('admin'),
      permissions,
    };
  }
  async validateSession(userPublicId: string, sessionId: string) {
    const session = await this.sessions
      .findOne({
        publicId: sessionId,
        revokedAt: { $exists: false },
        expiresAt: { $gt: new Date() },
      })
      .select('userId')
      .lean();
    const user = session
      ? await this.users
          .findOne({
            _id: session.userId,
            publicId: userPublicId,
            status: { $ne: 'suspended' },
            deletedAt: { $exists: false },
          })
          .select('permissions')
          .lean()
      : null;
    return user?.permissions ?? null;
  }
  async loginWithGoogle(identity: { subject: string; email: string; name: string }) {
    const linked = await this.oauth
      .findOne({ provider: 'google', providerSubject: identity.subject })
      .lean();
    let user = linked ? await this.users.findById(linked.userId) : null;
    if (!user) {
      const existing = await this.users.findOne({ email: identity.email.toLowerCase() });
      if (existing)
        throw new ConflictException('Sign in with your existing method before linking Google');
      user = await this.users.create({
        email: identity.email,
        passwordHash: await argon2.hash(randomBytes(48), { type: argon2.argon2id }),
        displayName: identity.name,
        emailVerified: true,
      });
      await this.oauth.create({
        provider: 'google',
        providerSubject: identity.subject,
        userId: user._id,
      });
    }
    return this.createSession(user);
  }
  async forgot(email: string) {
    const user = await this.users.findOne({ email: email.toLowerCase() }).lean();
    if (user) {
      const token = await this.issueToken(user._id, 'password_reset', 30 * 60_000);
      await this.mail.send({
        to: user.email,
        subject: 'Reset your password',
        text: `Reset: ${process.env.WEB_URL}/reset-password?token=${encodeURIComponent(token)}`,
      });
    }
  }
  async reset(token: string, password: string) {
    const record = await this.consumeToken(token, 'password_reset');
    const hash = await argon2.hash(password, { type: argon2.argon2id });
    await this.users.updateOne({ _id: record.userId }, { $set: { passwordHash: hash } });
    await this.sessions.updateMany(
      { userId: record.userId, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } },
    );
  }
  async verifyEmail(token: string) {
    const record = await this.consumeToken(token, 'email_verification');
    await this.users.updateOne({ _id: record.userId }, { $set: { emailVerified: true } });
  }
  async changePassword(userPublicId: string, current: string, next: string) {
    const user = await this.users.findOne({ publicId: userPublicId }).select('+passwordHash');
    if (!user || !(await argon2.verify(user.passwordHash, current)))
      throw new UnauthorizedException('Current password is invalid');
    user.passwordHash = await argon2.hash(next, { type: argon2.argon2id });
    await user.save();
    await this.revokeAll(userPublicId);
    await this.audit.append({
      actorId: userPublicId,
      action: 'password.change',
      targetType: 'user',
      targetId: userPublicId,
    });
  }
  async deleteAccount(userPublicId: string) {
    const user = await this.users.findOneAndUpdate(
      { publicId: userPublicId, deletedAt: { $exists: false } },
      {
        $set: {
          deletedAt: new Date(),
          email: `deleted+${randomUUID()}@invalid.local`,
          displayName: 'Deleted user',
        },
        $unset: { passwordHash: 1 },
      },
      { returnDocument: 'after' },
    );
    if (user) {
      await this.sessions.updateMany({ userId: user._id }, { $set: { revokedAt: new Date() } });
      await this.audit.append({
        actorId: userPublicId,
        action: 'account.delete',
        targetType: 'user',
        targetId: userPublicId,
      });
    }
  }
  private async createSession(user: UserDocument) {
    const refresh = randomBytes(48).toString('base64url');
    const session = await this.sessions.create({
      userId: user._id,
      refreshHash: this.hash(refresh),
      familyId: randomUUID(),
      expiresAt: new Date(Date.now() + 30 * 24 * 3600_000),
    });
    return {
      access: await this.access(user, session.publicId),
      refresh,
      user: this.publicUser(user),
    };
  }
  private access(user: UserDocument, sessionId: string) {
    return this.jwt.signAsync(
      { userId: user.publicId, sessionId, permissions: user.permissions },
      { secret: process.env.ACCESS_TOKEN_SECRET!, expiresIn: '15m' },
    );
  }
  private hash(value: string) {
    return createHash('sha256').update(value).digest('hex');
  }
  private publicUser(user: UserDocument) {
    return {
      id: user.publicId,
      email: user.email,
      name: user.displayName ?? user.email.split('@')[0] ?? 'User',
      roles: user.roles,
      permissions: user.permissions,
    };
  }
  private async issueToken(userId: Types.ObjectId, type: string, ttl: number) {
    const raw = randomBytes(32).toString('base64url');
    await this.tokens.create({
      userId,
      type,
      tokenHash: this.hash(raw),
      expiresAt: new Date(Date.now() + ttl),
    });
    return raw;
  }
  private async consumeToken(raw: string, type: string) {
    const record = await this.tokens
      .findOneAndUpdate(
        {
          tokenHash: this.hash(raw),
          type,
          usedAt: { $exists: false },
          expiresAt: { $gt: new Date() },
        },
        { $set: { usedAt: new Date() } },
        { returnDocument: 'after' },
      )
      .select('+tokenHash');
    if (!record) throw new UnauthorizedException('Token is invalid or expired');
    return record;
  }
}
