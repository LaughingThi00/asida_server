import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PaddleCheckout {
  @ApiProperty({ enum: ['paddle'] }) provider!: 'paddle';
  @ApiProperty() paymentId!: string;
  @ApiProperty() transactionId!: string;
  @ApiProperty({ enum: ['pending'] }) status!: 'pending';
}

export class Pay2sCheckout {
  @ApiProperty({ enum: ['pay2s'] }) provider!: 'pay2s';
  @ApiProperty() paymentId!: string;
  @ApiProperty() qrPayload!: string;
  @ApiPropertyOptional({ format: 'uri' }) qrImageUrl?: string;
  @ApiProperty() transferCode!: string;
  @ApiProperty() amount!: number;
  @ApiProperty() currency!: string;
  @ApiProperty({ format: 'date-time' }) expiresAt!: Date;
  @ApiProperty({ enum: ['pending'] }) status!: 'pending';
}

export class Payment {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ['paddle', 'pay2s'] }) provider!: 'paddle' | 'pay2s';
  @ApiProperty({ enum: ['pending', 'succeeded', 'failed', 'expired', 'refunded'] }) status!:
    | 'pending'
    | 'succeeded'
    | 'failed'
    | 'expired'
    | 'refunded';
  @ApiProperty({ format: 'date-time' }) updatedAt!: Date;
  @ApiPropertyOptional() message?: string;
}
