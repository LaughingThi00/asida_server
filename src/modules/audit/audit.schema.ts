import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
@Schema({ timestamps: true, collection: 'audit_events' })
export class AuditEvent {
  @Prop({ required: true, index: true }) actorId!: string;
  @Prop({ required: true, index: true }) action!: string;
  @Prop({ required: true }) targetType!: string;
  @Prop({ required: true }) targetId!: string;
  @Prop() requestId?: string;
  @Prop() reason?: string;
  @Prop({ type: Object, default: {} }) metadata!: Record<string, unknown>;
}
export const AuditEventSchema = SchemaFactory.createForClass(AuditEvent);
AuditEventSchema.index({ createdAt: -1 });
AuditEventSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });
