import { CanActivate, ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TurnstileService } from './turnstile.service.js';
const ACTION = 'turnstileAction';
export type TurnstileAction = 'signup' | 'login' | 'forgot_password' | 'contact' | 'submission';
export const Turnstile = (action: TurnstileAction) => SetMetadata(ACTION, action);
@Injectable()
export class TurnstileGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private service: TurnstileService,
  ) {}
  async canActivate(ctx: ExecutionContext) {
    const action = this.reflector.getAllAndOverride<TurnstileAction>(ACTION, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!action) return true;
    const req = ctx
      .switchToHttp()
      .getRequest<{ body?: { turnstileToken?: unknown }; ip?: string }>();
    await this.service.verify(req.body?.turnstileToken, action, req.ip);
    return true;
  }
}
