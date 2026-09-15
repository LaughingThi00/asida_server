import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PaymentsModule } from '../payments/payments.module.js';
import { WebhookEvent, WebhookEventSchema } from './webhook-event.schema.js';
import { WebhooksController } from './webhooks.controller.js';
@Module({
  imports: [
    PaymentsModule,
    MongooseModule.forFeature([{ name: WebhookEvent.name, schema: WebhookEventSchema }]),
  ],
  controllers: [WebhooksController],
})
export class WebhooksModule {}
