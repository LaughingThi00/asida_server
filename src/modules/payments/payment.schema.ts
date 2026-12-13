import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { HydratedDocument } from 'mongoose';
import { publicId } from '../../common/public-id.js';
export enum PaymentStatus {
  Pending = 'pending',
  Paid = 'paid',
  Expired = 'expired',
  Failed = 'failed',
  Cancelled = 'cancelled',
  ManualReview = 'manual_review',
  Refunded = 'refunded',
}
export enum PaymentProvider {
  Pay2s = 'pay2s',
  Paddle = 'paddle',
}
@Schema({ timestamps: true, collection: 'payment_orders' })
export class PaymentOrder {
  @Prop({ default: () => publicId('pay'), unique: true, immutable: true }) publicId!: string;
  @Prop({ type: Types.ObjectId, index: true }) userId?: Types.ObjectId;
  /** Opaque owner for guest checkouts (for example a dating submission public ID). */
  @Prop({ index: true }) subjectId?: string;
  @Prop({ type: String, enum: PaymentProvider, required: true }) provider!: PaymentProvider;
  @Prop({ type: String, enum: PaymentStatus, default: PaymentStatus.Pending, index: true })
  status!: PaymentStatus;
  @Prop({ required: true, min: 1 }) amountMinor!: number;
  @Prop({ required: true, uppercase: true }) currency!: string;
  @Prop({ required: true }) purpose!: string;
  @Prop() planPriceId?: string;
  @Prop() planId?: string;
  @Prop() billingInterval?: string;
  @Prop({ unique: true, sparse: true }) applicationReference?: string;
  @Prop() requestIdempotencyKey?: string;
  @Prop({ unique: true, sparse: true }) providerOrderId?: string;
  @Prop() checkoutUrl?: string;
  @Prop() qrImageUrl?: string;
  @Prop() expiresAt?: Date;
  @Prop() paidAt?: Date;
  @Prop({ type: Object }) metadata?: Record<string, string>;
}
export type PaymentOrderDocument = HydratedDocument<PaymentOrder>;
export const PaymentOrderSchema = SchemaFactory.createForClass(PaymentOrder);
PaymentOrderSchema.index({ provider: 1, providerOrderId: 1 }, { unique: true, sparse: true });
PaymentOrderSchema.index({ userId: 1, requestIdempotencyKey: 1 }, { unique: true, sparse: true });
PaymentOrderSchema.index({ status: 1, expiresAt: 1 });
PaymentOrderSchema.index({ userId: 1, createdAt: -1 });
@Schema({ timestamps: true, collection: 'payment_transactions' })
export class PaymentTransaction {
  @Prop({ required: true }) provider!: string;
  @Prop({ required: true }) providerTransactionId!: string;
  @Prop({ required: true }) paymentId!: string;
  @Prop({ required: true }) amountMinor!: number;
  @Prop({ required: true }) currency!: string;
  @Prop({ required: true }) payloadHash!: string;
}
export const PaymentTransactionSchema = SchemaFactory.createForClass(PaymentTransaction);
PaymentTransactionSchema.index({ provider: 1, providerTransactionId: 1 }, { unique: true });
PaymentTransactionSchema.index({ paymentId: 1 }, { unique: true });
@Schema({ timestamps: true, collection: 'subscriptions' })
export class Subscription {
  @Prop({ default: () => publicId('sub'), unique: true, immutable: true }) publicId!: string;
  @Prop({ type: Types.ObjectId, required: true, index: true }) userId!: Types.ObjectId;
  @Prop({ required: true }) planId!: string;
  @Prop({ required: true }) provider!: string;
  @Prop({ required: true }) providerSubscriptionId!: string;
  @Prop({ required: true }) status!: string;
  @Prop() currentPeriodEndsAt?: Date;
  @Prop() cancelledAt?: Date;
}
export const SubscriptionSchema = SchemaFactory.createForClass(Subscription);
SubscriptionSchema.index({ provider: 1, providerSubscriptionId: 1 }, { unique: true });
