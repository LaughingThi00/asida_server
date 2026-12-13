import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { publicId } from '../../common/public-id.js';
import { Gender, Intimacy, Origin, SubmissionStatus } from './dating.constants.js';

@Schema({ _id: false })
export class SubmissionPhoto {
  @Prop({ required: true, min: 1, max: 3 }) slot!: number;
  @Prop({ required: true }) mediaId!: string;
}

@Schema({ timestamps: true, collection: 'dating_submissions' })
export class DatingSubmission {
  @Prop({ default: () => publicId('sub'), unique: true, immutable: true }) publicId!: string;
  /** SHA-256 of the guest secret held only in the HttpOnly cookie. */
  @Prop({ required: true, select: false }) secretHash!: string;
  @Prop({ type: String, enum: SubmissionStatus, default: SubmissionStatus.Draft, index: true })
  status!: SubmissionStatus;
  @Prop({ default: 'vi' }) locale!: string;

  @Prop({ type: String, enum: Origin }) origin?: Origin;
  @Prop() fullName?: string;
  @Prop({ type: String, enum: Gender }) gender?: Gender;
  @Prop({ type: String, enum: Gender }) seeking?: Gender;
  @Prop() nickname?: string;
  @Prop() birthYear?: number;
  @Prop() province?: string;
  @Prop() bio?: string;
  @Prop() needsFinancialBackground?: boolean;
  @Prop({ type: String, enum: Intimacy }) intimacy?: Intimacy;
  @Prop({ lowercase: true, trim: true, index: true }) email?: string;
  @Prop() phone?: string;

  @Prop({ type: [SubmissionPhoto], default: [] }) photos!: SubmissionPhoto[];

  @Prop() consentAt?: Date;
  @Prop() consentVersion?: string;
  @Prop() paymentId?: string;
  @Prop() paidAt?: Date;
  /** Null until an admin opens the submission; drives the "new" badge. */
  @Prop() adminSeenAt?: Date;
  @Prop() adminNote?: string;
}
export type DatingSubmissionDocument = HydratedDocument<DatingSubmission>;
export const DatingSubmissionSchema = SchemaFactory.createForClass(DatingSubmission);
DatingSubmissionSchema.index({ status: 1, createdAt: -1 });
DatingSubmissionSchema.index({ status: 1, adminSeenAt: 1 });

@Schema({ timestamps: true, collection: 'dating_matches' })
export class DatingMatch {
  @Prop({ default: () => publicId('mat'), unique: true, immutable: true }) publicId!: string;
  @Prop({ required: true, index: true }) aId!: string;
  @Prop({ required: true, index: true }) bId!: string;
  /** Sorted pair key so a pair can only be matched once. */
  @Prop({ required: true, unique: true }) pairKey!: string;
  @Prop({ required: true }) createdBy!: string;
  @Prop() emailedAt?: Date;
  @Prop() note?: string;
}
export type DatingMatchDocument = HydratedDocument<DatingMatch>;
export const DatingMatchSchema = SchemaFactory.createForClass(DatingMatch);
