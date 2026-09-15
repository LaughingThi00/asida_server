import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
@Schema({ timestamps: true, collection: 'account_tokens' })
export class AccountToken {
  @Prop({ type: Types.ObjectId, required: true, index: true }) userId!: Types.ObjectId;
  @Prop({ enum: ['email_verification', 'password_reset'], required: true }) type!: string;
  @Prop({ required: true, unique: true, select: false }) tokenHash!: string;
  @Prop({ required: true, expires: 0 }) expiresAt!: Date;
  @Prop() usedAt?: Date;
}
export const AccountTokenSchema = SchemaFactory.createForClass(AccountToken);
