import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { GoogleOAuthService } from '../../src/modules/auth/google-oauth.service.js';
import { PermissionsGuard } from '../../src/modules/authorization/permissions.guard.js';

describe('OAuth state setup', () => {
  it('stores one-use state with PKCE and an allowlisted return path', async () => {
    process.env.API_URL = 'https://api.example.com';
    process.env.WEB_URL = 'https://web.example.com';
    const redis = {
      connect: vi.fn(),
      key: vi.fn((_scope: string, id: string) => `oauth:${id}`),
      client: { set: vi.fn(async () => 'OK') },
    };
    const service = new GoogleOAuthService(
      redis as never,
      { getRequired: vi.fn(async () => 'client-id') } as never,
      {} as never,
    );
    const result = await service.begin('/account?tab=billing');
    const url = new URL(result.url);
    expect(url.searchParams.get('state')).toBe(result.state);
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(redis.client.set).toHaveBeenCalledWith(
      expect.any(String),
      expect.stringContaining('/account?tab=billing'),
      'EX',
      600,
      'NX',
    );
  });
  it('rejects cross-origin return URLs', async () => {
    process.env.WEB_URL = 'https://web.example.com';
    const service = new GoogleOAuthService({} as never, {} as never, {} as never);
    await expect(service.begin('https://evil.example/steal')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});

describe('permission guard', () => {
  it('denies a missing required permission', () => {
    const reflector = { getAllAndOverride: vi.fn(() => ['payment.manage']) };
    const context = {
      getHandler: () => null,
      getClass: () => null,
      switchToHttp: () => ({ getRequest: () => ({ user: { permissions: ['payment.read'] } }) }),
    } as unknown as ExecutionContext;
    expect(() => new PermissionsGuard(reflector as never).canActivate(context)).toThrow(
      ForbiddenException,
    );
  });
});
