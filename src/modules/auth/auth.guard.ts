import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service.js';
import { AuthenticatedPrincipal } from '../../common/request-context.js';
import { cookieNames } from '../../config/cookies.js';
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private auth: AuthService,
  ) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx
      .switchToHttp()
      .getRequest<{ cookies?: Record<string, string>; user?: AuthenticatedPrincipal }>();
    const token = req.cookies?.[cookieNames.access];
    if (!token) throw new UnauthorizedException();
    try {
      const principal = await this.jwt.verifyAsync<AuthenticatedPrincipal>(token, {
        secret: process.env.ACCESS_TOKEN_SECRET!,
      });
      const permissions = await this.auth.validateSession(principal.userId, principal.sessionId);
      if (!permissions) throw new Error('revoked');
      req.user = { ...principal, permissions };
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}
