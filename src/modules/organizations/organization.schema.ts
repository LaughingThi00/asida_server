import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { publicId } from '../../common/public-id.js';
@Schema({ timestamps: true, collection: 'organizations' })
export class Organization {
  @Prop({ default: () => publicId('org'), unique: true, immutable: true }) publicId!: string;
  @Prop({ required: true }) name!: string;
  @Prop({ type: Types.ObjectId, required: true, index: true }) ownerUserId!: Types.ObjectId;
  @Prop({ default: true }) active!: boolean;
}
export const OrganizationSchema = SchemaFactory.createForClass(Organization);
@Schema({ timestamps: true, collection: 'organization_memberships' })
export class OrganizationMembership {
  @Prop({ type: Types.ObjectId, required: true }) organizationId!: Types.ObjectId;
  @Prop({ type: Types.ObjectId, required: true }) userId!: Types.ObjectId;
  @Prop({ enum: ['owner', 'admin', 'member'], required: true }) role!: string;
  @Prop({ default: 'active' }) status!: string;
}
export const OrganizationMembershipSchema = SchemaFactory.createForClass(OrganizationMembership);
OrganizationMembershipSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
OrganizationMembershipSchema.index({ userId: 1, status: 1 });
