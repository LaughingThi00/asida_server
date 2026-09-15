import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { HydratedDocument } from 'mongoose';
import { publicId } from '../../common/public-id.js';
import { PaymentProvider } from '../payments/payment.schema.js';
@Schema({ timestamps: true, collection: 'plans' })
export class Plan {
  @Prop({ default: () => publicId('plan'), unique: true, immutable: true }) publicId!: string;
  @Prop({ required: true, unique: true }) key!: string;
  @Prop({ required: true }) name!: string;
  @Prop({ default: true }) active!: boolean;
  @Prop({ type: Object, default: {} }) entitlements!: Record<string, boolean | number | string>;
}
export const PlanSchema = SchemaFactory.createForClass(Plan);
export type PlanDocument = HydratedDocument<Plan>;
@Schema({ timestamps: true, collection: 'plan_prices' })
export class PlanPrice {
  @Prop({ default: () => publicId('price'), unique: true, immutable: true }) publicId!: string;
  @Prop({ type: Types.ObjectId, required: true, index: true }) planId!: Types.ObjectId;
  @Prop({ type: String, enum: PaymentProvider, required: true }) provider!: PaymentProvider;
  @Prop({ required: true, min: 1 }) amountMinor!: number;
  @Prop({ required: true, uppercase: true }) currency!: string;
  @Prop({ enum: ['one_time', 'month', 'year'], required: true }) interval!: string;
  @Prop() providerPriceId?: string;
  @Prop({ default: true }) active!: boolean;
}
export const PlanPriceSchema = SchemaFactory.createForClass(PlanPrice);
export type PlanPriceDocument = HydratedDocument<PlanPrice>;
PlanPriceSchema.index({ planId: 1, provider: 1, currency: 1, interval: 1 }, { unique: true });
