import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { HydratedDocument } from 'mongoose';
import { publicId } from '../../common/public-id.js';
@Schema({ timestamps: true, collection: 'sessions' })
export class Session {
  @Prop({ default: () => publicId('ses'), unique: true, immutable: true }) publicId!: string;
  @Prop({ type: Types.ObjectId, required: true, index: true }) userId!: Types.ObjectId;
  @Prop({ required: true, select: false, unique: true }) refreshHash!: string;
  @Prop({ type: [String], default: [], select: false }) previousRefreshHashes!: string[];
  @Prop({ required: true, index: true }) familyId!: string;
  @Prop({ default: 0 }) version!: number;
  @Prop({ required: true, index: { expireAfterSeconds: 0 } }) expiresAt!: Date;
  @Prop() revokedAt?: Date;
  @Prop() lastUsedAt?: Date;
  @Prop() ip?: string;
  @Prop() userAgent?: string;
  createdAt!: Date;
  updatedAt!: Date;
}
export type SessionDocument = HydratedDocument<Session>;
export const SessionSchema = SchemaFactory.createForClass(Session);
SessionSchema.index({ userId: 1, revokedAt: 1 });
SessionSchema.index({ previousRefreshHashes: 1 }, { sparse: true });
