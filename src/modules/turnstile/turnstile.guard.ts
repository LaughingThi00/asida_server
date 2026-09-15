import { CanActivate, ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TurnstileService } from './turnstile.service.js';
const ACTION = 'turnstileAction';
export const Turnstile = (action: string) => SetMetadata(ACTION, action);
@Injectable()
export class TurnstileGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private service: TurnstileService,
  ) {}
  async canActivate(ctx: ExecutionContext) {
    const action = this.reflector.getAllAndOverride<string>(ACTION, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!action) return true;
    const req = ctx
      .switchToHttp()
      .getRequest<{ body?: { turnstileToken?: string }; ip?: string }>();
    await this.service.verify(req.body?.turnstileToken ?? '', action, req.ip);
    return true;
  }
}
