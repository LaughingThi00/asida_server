import { IsEnum, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { PaymentProvider } from './payment.schema.js';
export class CreateCheckoutDto {
  @ApiProperty({ enum: PaymentProvider }) @IsEnum(PaymentProvider) provider!: PaymentProvider;
  @ApiProperty() @IsString() planId!: string;
}
