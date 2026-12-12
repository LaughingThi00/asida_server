import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { getRequestPath } from './request-context.js';
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<FastifyReply>();
    const request = host.switchToHttp().getRequest<FastifyRequest>();
    const status =
      error instanceof HttpException ? error.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const value = error instanceof HttpException ? error.getResponse() : 'Internal server error';
    const message =
      typeof value === 'string'
        ? value
        : ((value as { message?: unknown }).message ?? 'Request failed');
    response.status(status).send({
      statusCode: status,
      message,
      path: getRequestPath(request.url),
      requestId: request.id,
      timestamp: new Date().toISOString(),
    });
  }
}
