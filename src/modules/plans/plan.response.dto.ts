import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class Plan {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ enum: ['free', 'one_time', 'subscription'] }) kind!:
    | 'free'
    | 'one_time'
    | 'subscription';
  @ApiProperty() currency!: string;
  @ApiProperty() displayPrice!: string;
  @ApiPropertyOptional({ enum: ['month', 'year'] }) billingInterval?: 'month' | 'year';
  @ApiProperty({ type: [String] }) features!: string[];
  @ApiProperty() available!: boolean;
  @ApiProperty({ enum: ['paddle', 'pay2s'] }) provider!: 'paddle' | 'pay2s';
}
