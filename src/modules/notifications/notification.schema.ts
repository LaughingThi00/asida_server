import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { publicId } from '../../common/public-id.js';

@Schema({ timestamps: true, collection: 'notifications' })
export class Notification {
  @Prop({ default: () => publicId('ntf'), unique: true, immutable: true }) publicId!: string;
  @Prop({ type: Types.ObjectId, required: true, index: true }) userId!: Types.ObjectId;
  @Prop({ required: true }) type!: string;
  @Prop({ unique: true, sparse: true, immutable: true }) sourceKey?: string;
  @Prop({ type: Object, default: {} }) payload!: Record<string, unknown>;
  @Prop() readAt?: Date;
}

export const NotificationSchema = SchemaFactory.createForClass(Notification);
NotificationSchema.index({ userId: 1, createdAt: -1 });
