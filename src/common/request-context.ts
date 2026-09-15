import { createParamDecorator, ExecutionContext } from '@nestjs/common';
export interface AuthenticatedPrincipal {
  userId: string;
  sessionId: string;
  permissions: string[];
}
export const Principal = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest<{ user?: AuthenticatedPrincipal }>().user,
);
