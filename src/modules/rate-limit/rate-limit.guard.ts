import {
  CanActivate,
  ExecutionContext,
  HttpException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHash } from 'node:crypto';
import { RedisService } from '../../infrastructure/redis.service.js';
export interface RatePolicy {
  limit: number;
  windowSeconds: number;
  category: string;
}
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
    const req = ctx.switchToHttp().getRequest<{ ip: string; body?: { email?: string } }>();
    const account =
      policy.category === 'auth' && req.body?.email
        ? `:${createHash('sha256').update(req.body.email.toLowerCase()).digest('hex').slice(0, 16)}`
        : '';
    const bucket = Math.floor(Date.now() / (policy.windowSeconds * 1000));
    const key = this.redis.key('rate', `${policy.category}:${req.ip}${account}:${bucket}`);
    try {
      await this.redis.connect();
      const count = await this.redis.client.incr(key);
      if (count === 1) await this.redis.client.expire(key, policy.windowSeconds + 1);
      if (count > policy.limit) throw new HttpException('Too many requests', 429);
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (process.env.NODE_ENV === 'production')
        throw new HttpException('Rate limiter unavailable', 503);
    }
    return true;
  }
}
