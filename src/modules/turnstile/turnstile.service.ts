import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import {
  ForbiddenException,
  Injectable,
  OnApplicationBootstrap,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../../infrastructure/redis.service.js';
import { ConfigManagerService } from '../config-manager/config-manager.service.js';
import {
  parseTurnstileConfig,
  TURNSTILE_TOKEN_MAX_LENGTH,
  TURNSTILE_TOKEN_TTL_SECONDS,
} from './turnstile.config.js';

@Injectable()
export class TurnstileService implements OnApplicationBootstrap {
  constructor(
    private readonly bootstrap: ConfigService,
    private readonly config: ConfigManagerService,
    private readonly redis: RedisService,
  ) {}

  async onApplicationBootstrap() {
    if (this.enabled()) await this.getPolicy();
  }

  async verify(token: unknown, expectedAction: string, remoteIp?: string) {
    if (!this.enabled()) return;
    if (typeof token !== 'string' || !token.trim() || token.length > TURNSTILE_TOKEN_MAX_LENGTH)
      throw new ForbiddenException('Turnstile verification failed');

    let result: unknown;
    let expectedHostnames: string[];
    try {
      const policy = await this.getPolicy();
      expectedHostnames = policy.expectedHostnames;
      const body = new URLSearchParams({ secret: policy.secretKey, response: token });
      if (remoteIp && isIP(remoteIp)) body.set('remoteip', remoteIp);
      const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body,
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new Error('Siteverify returned an error');
      result = await response.json();
    } catch {
      throw new ServiceUnavailableException('Turnstile verification unavailable');
    }

    if (typeof result !== 'object' || result === null || !('success' in result))
      throw new ServiceUnavailableException('Turnstile verification unavailable');
    const verification = result as { success: unknown; action?: unknown; hostname?: unknown };
    if (typeof verification.success !== 'boolean')
      throw new ServiceUnavailableException('Turnstile verification unavailable');
    if (
      !verification.success ||
      verification.action !== expectedAction ||
      typeof verification.hostname !== 'string' ||
      !expectedHostnames.includes(verification.hostname.toLowerCase())
    )
      throw new ForbiddenException('Turnstile verification failed');

    // Siteverify redemption propagates across regions. Enforce single use across our replicas.
    const digest = createHash('sha256').update(token).digest('hex');
    let redeemed: string | null;
    try {
      await this.redis.connect();
      redeemed = await this.redis.client.set(
        this.redis.key('turnstile', digest),
        '1',
        'EX',
        TURNSTILE_TOKEN_TTL_SECONDS,
        'NX',
      );
    } catch {
      throw new ServiceUnavailableException('Turnstile verification unavailable');
    }
    if (redeemed !== 'OK') throw new ForbiddenException('Turnstile verification failed');
  }

  private enabled(): boolean {
    return this.bootstrap.get('TURNSTILE_MODE') === 'enabled';
  }

  private async getPolicy() {
    const [secret, hostnames] = await Promise.all([
      this.config.get('TURNSTILE_SECRET_KEY'),
      this.config.get('TURNSTILE_EXPECTED_HOSTNAMES'),
    ]);
    return parseTurnstileConfig(secret, hostnames);
  }
}
