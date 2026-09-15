import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiExtraModels,
  ApiHeader,
  ApiOkResponse,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { FastifyReply } from 'fastify';
import { AuthenticatedPrincipal, Principal } from '../../common/request-context.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CsrfGuard } from '../auth/csrf.guard.js';
import { CreateCheckoutDto } from './payments.dto.js';
import { PaymentsService } from './payments.service.js';
import { PaddleCheckout, Pay2sCheckout, Payment } from './payments.response.dto.js';
@ApiTags('payments')
@ApiExtraModels(PaddleCheckout, Pay2sCheckout, Payment)
@Controller('payments')
@UseGuards(AuthGuard)
export class PaymentsController {
  constructor(private payments: PaymentsService) {}
  @Post('checkouts')
  @ApiHeader({ name: 'Idempotency-Key', required: false })
  @ApiCreatedResponse({ schema: { $ref: '#/components/schemas/CheckoutResult' } })
  @UseGuards(CsrfGuard)
  create(
    @Principal() p: AuthenticatedPrincipal,
    @Headers('idempotency-key') key: string | undefined,
    @Body() dto: CreateCheckoutDto,
  ) {
    if (key && !/^[A-Za-z0-9_-]{16,128}$/.test(key))
      throw new BadRequestException('Invalid Idempotency-Key header');
    return this.payments.create(p.userId, {
      provider: dto.provider,
      planPriceId: dto.planId,
      ...(key ? { idempotencyKey: key } : {}),
    });
  }
  @Get(':paymentId/qr') @ApiProduces('image/png') qr(
    @Principal() p: AuthenticatedPrincipal,
    @Param('paymentId') id: string,
    @Res() reply: FastifyReply,
  ) {
    return this.payments.qr(p.userId, id, reply);
  }
  @Get(':paymentId') @ApiOkResponse({ type: Payment }) get(
    @Principal() p: AuthenticatedPrincipal,
    @Param('paymentId') id: string,
  ) {
    return this.payments.get(p.userId, id);
  }
}
