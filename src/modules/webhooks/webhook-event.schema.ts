import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
@Schema({ timestamps: true, collection: 'webhook_events' })
export class WebhookEvent {
  @Prop({ required: true }) provider!: string;
  @Prop({ required: true }) providerEventId!: string;
  @Prop({ required: true }) eventType!: string;
  @Prop({ required: true }) payloadHash!: string;
  @Prop({ enum: ['received', 'processed', 'failed', 'ignored'], default: 'received' })
  status!: string;
  @Prop() error?: string;
  @Prop() processedAt?: Date;
}
export const WebhookEventSchema = SchemaFactory.createForClass(WebhookEvent);
WebhookEventSchema.index({ provider: 1, providerEventId: 1 }, { unique: true });
WebhookEventSchema.index({ status: 1, createdAt: -1 });
