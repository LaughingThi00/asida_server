import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { publicId } from '../../common/public-id.js';
@Schema({ timestamps: true, collection: 'reports' })
export class Report {
  @Prop({ default: () => publicId('rpt'), unique: true, immutable: true }) publicId!: string;
  @Prop({ type: Types.ObjectId, required: true, index: true }) reporterUserId!: Types.ObjectId;
  @Prop({ required: true }) targetType!: string;
  @Prop({ required: true }) targetId!: string;
  @Prop({ required: true }) reason!: string;
  @Prop() details?: string;
  @Prop({ enum: ['open', 'reviewing', 'resolved', 'rejected'], default: 'open', index: true })
  status!: string;
  @Prop() moderatorId?: string;
  @Prop() resolution?: string;
}
export const ReportSchema = SchemaFactory.createForClass(Report);
ReportSchema.index({ status: 1, createdAt: 1 });
