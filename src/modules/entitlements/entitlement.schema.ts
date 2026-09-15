import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
@Schema({ timestamps: true, collection: 'entitlement_grants' })
export class EntitlementGrant {
  @Prop({ type: Types.ObjectId, required: true, index: true }) userId!: Types.ObjectId;
  @Prop({ type: Types.ObjectId, required: true }) planId!: Types.ObjectId;
  @Prop({ required: true }) sourcePaymentId!: string;
  @Prop({ required: true }) startsAt!: Date;
  @Prop() endsAt?: Date;
  @Prop({ type: Object, default: {} }) values!: Record<string, boolean | number | string>;
  @Prop({ default: true }) active!: boolean;
}
export const EntitlementGrantSchema = SchemaFactory.createForClass(EntitlementGrant);
EntitlementGrantSchema.index({ sourcePaymentId: 1 }, { unique: true });
EntitlementGrantSchema.index({ userId: 1, active: 1, endsAt: 1 });
