import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
@Schema({ timestamps: true, collection: 'runtime_config' })
export class RuntimeConfig {
  @Prop({ required: true, unique: true, type: String }) key!: string;
  @Prop({ required: true }) value!: string;
  @Prop({ required: true }) encrypted!: boolean;
  @Prop() iv?: string;
  @Prop() authTag?: string;
  @Prop({ default: 1 }) keyVersion!: number;
  @Prop({ default: 1 }) version!: number;
  @Prop() updatedBy?: string;
}
export type RuntimeConfigDocument = HydratedDocument<RuntimeConfig>;
export const RuntimeConfigSchema = SchemaFactory.createForClass(RuntimeConfig);
