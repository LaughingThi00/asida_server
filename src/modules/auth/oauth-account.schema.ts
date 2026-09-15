import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
@Schema({ timestamps: true, collection: 'oauth_accounts' })
export class OAuthAccount {
  @Prop({ required: true }) provider!: string;
  @Prop({ required: true }) providerSubject!: string;
  @Prop({ type: Types.ObjectId, required: true, index: true }) userId!: Types.ObjectId;
}
export const OAuthAccountSchema = SchemaFactory.createForClass(OAuthAccount);
OAuthAccountSchema.index({ provider: 1, providerSubject: 1 }, { unique: true });
