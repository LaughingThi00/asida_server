import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS } from './permissions.js';
import { AuthenticatedPrincipal } from '../../common/request-context.js';
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(ctx: ExecutionContext) {
    const required =
      this.reflector.getAllAndOverride<string[]>(PERMISSIONS, [ctx.getHandler(), ctx.getClass()]) ??
      [];
    const p = ctx.switchToHttp().getRequest<{ user?: AuthenticatedPrincipal }>().user;
    if (!required.every((x) => p?.permissions.includes(x))) throw new ForbiddenException();
    return true;
  }
}
