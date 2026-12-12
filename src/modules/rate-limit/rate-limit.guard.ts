import {
  CanActivate,
  ExecutionContext,
  HttpException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHmac } from 'node:crypto';
import { RedisService } from '../../infrastructure/redis.service.js';
export interface RatePolicy {
  limit: number;
  windowSeconds: number;
  category: string;
  accountLimit?: number;
}
const incrementWithExpiry = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return count
`;
const RATE_POLICY = 'ratePolicy';
const SKIP_RATE_LIMIT = 'skipRateLimit';
export const RateLimit = (policy: RatePolicy) => SetMetadata(RATE_POLICY, policy);
export const SkipRateLimit = () => SetMetadata(SKIP_RATE_LIMIT, true);
@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private redis: RedisService,
  ) {}
  async canActivate(ctx: ExecutionContext) {
    if (
      ctx.getType() !== 'http' ||
      this.reflector.getAllAndOverride<boolean>(SKIP_RATE_LIMIT, [ctx.getHandler(), ctx.getClass()])
    )
      return true;
    const policy = this.reflector.getAllAndOverride<RatePolicy>(RATE_POLICY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]) ?? { category: 'general', limit: 120, windowSeconds: 60 };
    const req = ctx.switchToHttp().getRequest<{ ip: string; body?: { email?: unknown } }>();
    try {
      await this.redis.connect();
      await this.limit(`${policy.category}:ip:${req.ip}`, policy.limit, policy.windowSeconds);
      const email = req.body?.email;
      if (policy.accountLimit && typeof email === 'string' && email.length <= 254) {
        const normalized = email.trim().toLowerCase();
        if (normalized) {
          const account = createHmac('sha256', process.env.ACCESS_TOKEN_SECRET!)
            .update(normalized)
            .digest('hex');
          await this.limit(
            `${policy.category}:account:${account}`,
            policy.accountLimit,
            policy.windowSeconds,
          );
        }
      }
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (process.env.NODE_ENV === 'production')
        throw new HttpException('Rate limiter unavailable', 503);
    }
    return true;
  }

  private async limit(id: string, limit: number, window: number): Promise<void> {
    const key = this.redis.key('rate', id);
    const count = await this.redis.client.eval(incrementWithExpiry, 1, key, window);
    if (typeof count !== 'number') throw new Error('Invalid rate limit counter');
    if (count > limit) throw new HttpException('Too many requests', 429);
  }
}
