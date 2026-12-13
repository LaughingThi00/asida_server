import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { publicId } from '../../common/public-id.js';
@Schema({ timestamps: true, collection: 'media_assets' })
export class MediaAsset {
  @Prop({ default: () => publicId('media'), unique: true, immutable: true }) publicId!: string;
  @Prop({ type: Types.ObjectId, index: true }) ownerUserId?: Types.ObjectId;
  /** Opaque owner for guest uploads (for example a dating submission public ID). */
  @Prop({ index: true }) ownerRef?: string;
  @Prop({ required: true }) purpose!: string;
  @Prop({ enum: ['private', 'public'], default: 'private' }) visibility!: string;
  @Prop({ required: true, select: false }) objectKey!: string;
  @Prop({ required: true }) originalFilename!: string;
  @Prop({ required: true }) contentType!: string;
  @Prop({ default: 0 }) size!: number;
  @Prop() checksum?: string;
  @Prop() generation?: string;
  @Prop({
    enum: ['uploading', 'ready', 'deletion_pending', 'deleted', 'failed'],
    default: 'uploading',
    index: true,
  })
  status!: string;
  @Prop() deletedAt?: Date;
}
export const MediaAssetSchema = SchemaFactory.createForClass(MediaAsset);
MediaAssetSchema.index({ ownerUserId: 1, createdAt: -1 });
