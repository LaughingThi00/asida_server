import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { publicId } from '../../common/public-id.js';
@Schema({ timestamps: true, collection: 'action_definitions' })
export class ActionDefinition {
  @Prop({ default: () => publicId('act'), unique: true, immutable: true }) publicId!: string;
  @Prop({ required: true, unique: true }) key!: string;
  @Prop({ required: true }) name!: string;
  @Prop({ default: true }) active!: boolean;
}
export const ActionDefinitionSchema = SchemaFactory.createForClass(ActionDefinition);
@Schema({ timestamps: true, collection: 'action_prices' })
export class ActionPrice {
  @Prop({ type: Types.ObjectId, required: true }) actionId!: Types.ObjectId;
  @Prop({ type: Types.ObjectId, default: null }) planId!: Types.ObjectId | null;
  @Prop({ required: true, min: 0 }) credits!: number;
  @Prop({ default: true }) active!: boolean;
}
export const ActionPriceSchema = SchemaFactory.createForClass(ActionPrice);
ActionPriceSchema.index({ actionId: 1, planId: 1 }, { unique: true });
@Schema({ timestamps: true, collection: 'credit_accounts' })
export class CreditAccount {
  @Prop({ type: Types.ObjectId, required: true, unique: true }) userId!: Types.ObjectId;
  @Prop({ default: 0, min: 0 }) balance!: number;
}
export const CreditAccountSchema = SchemaFactory.createForClass(CreditAccount);
@Schema({ timestamps: true, collection: 'credit_ledger' })
export class CreditLedger {
  @Prop({ default: () => publicId('led'), unique: true, immutable: true }) publicId!: string;
  @Prop({ type: Types.ObjectId, required: true, index: true }) userId!: Types.ObjectId;
  @Prop({ required: true }) delta!: number;
  @Prop({ required: true }) reason!: string;
  @Prop({ required: true, unique: true }) idempotencyKey!: string;
  @Prop() actionKey?: string;
  @Prop() balanceAfter?: number;
}
export const CreditLedgerSchema = SchemaFactory.createForClass(CreditLedger);
CreditLedgerSchema.index({ userId: 1, createdAt: -1 });
