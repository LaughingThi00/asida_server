import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { cookieNames } from '../../config/cookies.js';
@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<{
      headers: Record<string, string | undefined>;
      cookies?: Record<string, string>;
    }>();
    const header = req.headers['x-csrf-token'] ?? '';
    const cookie = req.cookies?.[cookieNames.csrf] ?? '';
    const origin = req.headers.origin;
    const allowed = (process.env.CORS_ORIGINS ?? '')
      .split(',')
      .map((value) => value.trim())
      .includes(origin ?? '');
    const same =
      typeof header === 'string' &&
      typeof cookie === 'string' &&
      /^[A-Za-z0-9_-]{43}$/.test(header) &&
      /^[A-Za-z0-9_-]{43}$/.test(cookie) &&
      timingSafeEqual(Buffer.from(header), Buffer.from(cookie));
    if (!same || !allowed) throw new ForbiddenException('CSRF validation failed');
    return true;
  }
}
