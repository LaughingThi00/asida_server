import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
@Schema({ timestamps: true, collection: 'legal_consents' })
export class LegalConsent {
  @Prop({ type: Types.ObjectId, required: true }) userId!: Types.ObjectId;
  @Prop({ required: true }) documentType!: string;
  @Prop({ required: true }) version!: string;
  @Prop({ required: true }) acceptedAt!: Date;
  @Prop({ type: Object, default: {} }) metadata!: Record<string, string>;
}
export const LegalConsentSchema = SchemaFactory.createForClass(LegalConsent);
LegalConsentSchema.index({ userId: 1, documentType: 1, version: 1 }, { unique: true });
