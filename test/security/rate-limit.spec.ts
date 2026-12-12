import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RedisService } from '../../src/infrastructure/redis.service.js';
import { RateLimitGuard } from '../../src/modules/rate-limit/rate-limit.guard.js';

function fixture() {
  const reflector = {
    getAllAndOverride: (key: string) =>
      key === 'ratePolicy'
        ? { category: 'login', limit: 10, accountLimit: 30, windowSeconds: 60 }
        : undefined,
  };
  const redis = {
    connect: vi.fn(),
    key: (_scope: string, id: string) => id,
    client: { eval: vi.fn().mockResolvedValue(1) },
  };
  const guard = new RateLimitGuard(
    reflector as unknown as Reflector,
    redis as unknown as RedisService,
  );
  const context = (ip: string, email: unknown) =>
    ({
      getType: () => 'http',
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => ({ ip, body: { email } }) }),
    }) as unknown as ExecutionContext;
  return { guard, redis, context };
}

describe('rate limiting', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('limits IP and account independently', async () => {
    vi.stubEnv('ACCESS_TOKEN_SECRET', 'test-signing-secret');
    const { guard, redis, context } = fixture();
    await guard.canActivate(context('192.0.2.1', 'USER@example.com'));
    await guard.canActivate(context('192.0.2.2', 'user@example.com'));
    const keys = redis.client.eval.mock.calls.map((call) => call[2]);
    expect(keys[0]).toBe('login:ip:192.0.2.1');
    expect(keys[2]).toBe('login:ip:192.0.2.2');
    expect(keys[1]).toMatch(/^login:account:[a-f0-9]{64}$/);
    expect(keys[1]).toBe(keys[3]);
  });

  it('counts malformed input toward the IP limit before DTO validation', async () => {
    const { guard, redis, context } = fixture();
    redis.client.eval.mockResolvedValue(11);
    await expect(guard.canActivate(context('192.0.2.1', {}))).rejects.toMatchObject({
      status: 429,
    });
    expect(redis.client.eval).toHaveBeenCalledOnce();
  });

  it('rejects requests on Redis failure in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const { guard, redis, context } = fixture();
    redis.client.eval.mockRejectedValue(new Error('Redis offline'));
    await expect(guard.canActivate(context('192.0.2.1', undefined))).rejects.toMatchObject({
      status: 503,
    });
  });
});
