import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { publicId } from '../../common/public-id.js';
@Schema({ timestamps: true, collection: 'users' })
export class User {
  @Prop({ default: () => publicId('usr'), unique: true, immutable: true }) publicId!: string;
  @Prop({ required: true, unique: true, lowercase: true, trim: true }) email!: string;
  @Prop({ required: true, select: false }) passwordHash!: string;
  @Prop({ default: false }) emailVerified!: boolean;
  @Prop({ type: [String], default: ['user'] }) roles!: string[];
  @Prop({ type: [String], default: [] }) permissions!: string[];
  @Prop() displayName?: string;
  @Prop({ enum: ['active', 'suspended', 'pending'], default: 'active', index: true })
  status!: string;
  @Prop({ type: Object, default: { emailProduct: true, emailSecurity: true, inApp: true } })
  notificationPreferences!: Record<string, boolean>;
  @Prop() deletedAt?: Date;
}
export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);
