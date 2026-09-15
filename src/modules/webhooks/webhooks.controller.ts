import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  RawBodyRequest,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { createHash, timingSafeEqual } from 'node:crypto';
import { ConfigManagerService } from '../config-manager/config-manager.service.js';
import { PaddleAdapter } from '../payments/paddle.adapter.js';
import { Pay2sAdapter } from '../payments/pay2s.adapter.js';
import { PaymentsService } from '../payments/payments.service.js';
import { WebhookEvent } from './webhook-event.schema.js';
import { RateLimit } from '../rate-limit/rate-limit.guard.js';
@ApiTags('webhooks')
@RateLimit({ category: 'webhook', limit: 1000, windowSeconds: 60 })
@Controller('webhooks')
export class WebhooksController {
  constructor(
    private config: ConfigManagerService,
    private paddle: PaddleAdapter,
    private pay2s: Pay2sAdapter,
    private payments: PaymentsService,
    @InjectModel(WebhookEvent.name) private events: Model<WebhookEvent>,
  ) {}
  @Post('pay2s') @HttpCode(200) async handlePay2s(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: unknown,
  ) {
    const expected = await this.config.getRequired('PAY2S_WEBHOOK_TOKEN');
    const actual = (authorization ?? '').replace(/^Bearer\s+/i, '');
    if (
      actual.length !== expected.length ||
      !timingSafeEqual(Buffer.from(actual), Buffer.from(expected))
    )
      throw new UnauthorizedException('Invalid webhook authorization');
    let events;
    try {
      const root = body as { transactions?: unknown[] };
      const rows = Array.isArray(root?.transactions)
        ? root.transactions.filter(
            (row) => (row as { transferType?: unknown })?.transferType === 'IN',
          )
        : [body];
      if (rows.length === 0) throw new Error('Missing inbound transaction');
      events = rows.map((row) => this.pay2s.parseWebhook(row));
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Invalid Pay2S payload',
      );
    }
    const results = [];
    for (const event of events) results.push(await this.process(event));
    return results.length === 1 ? results[0] : { received: true, processed: results.length };
  }
  @Post('paddle') @HttpCode(200) async handlePaddle(
    @Headers('paddle-signature') signature: string | undefined,
    @Req() req: RawBodyRequest<FastifyRequest>,
  ) {
    if (!signature || !req.rawBody)
      throw new BadRequestException('Raw body and signature are required');
    let event;
    try {
      event = await this.paddle.verify(req.rawBody.toString('utf8'), signature);
    } catch {
      throw new BadRequestException('Invalid Paddle signature');
    }
    return this.process(event);
  }
  private async process(event: Awaited<ReturnType<PaddleAdapter['verify']>>) {
    const payloadHash = createHash('sha256').update(JSON.stringify(event.raw)).digest('hex');
    try {
      await this.events.create({
        provider: event.provider,
        providerEventId: event.eventId,
        eventType: event.type,
        payloadHash,
        status: 'received',
      });
    } catch (e: unknown) {
      if ((e as { code?: number }).code === 11000) {
        const existing = await this.events
          .findOne({ provider: event.provider, providerEventId: event.eventId })
          .lean();
        if (existing?.status === 'processed' || existing?.status === 'ignored')
          return { received: true, duplicate: true };
      } else throw e;
    }
    try {
      const result =
        event.type === 'transaction.completed' || event.type === 'bank.transfer.in'
          ? await this.payments.reconcile(event)
          : event.type.startsWith('subscription.')
            ? await this.payments.reconcileSubscription(event)
            : { outcome: 'ignored' };
      await this.events.updateOne(
        { provider: event.provider, providerEventId: event.eventId },
        {
          $set: {
            status:
              result.outcome === 'unmatched' || result.outcome === 'ignored'
                ? 'ignored'
                : 'processed',
            processedAt: new Date(),
          },
          $unset: { error: 1 },
        },
      );
      return { received: true };
    } catch (e: unknown) {
      await this.events.updateOne(
        { provider: event.provider, providerEventId: event.eventId },
        {
          $set: {
            status: 'failed',
            error: e instanceof Error ? e.message.slice(0, 500) : 'processing_failed',
          },
        },
      );
      throw e;
    }
  }
}
