import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Equals,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { TurnstileInput } from '../turnstile/turnstile.dto.js';
import {
  LOCALES,
  MAX_MATCHING_FEE_VND,
  MIN_MATCHING_FEE_VND,
  Gender,
  Intimacy,
  Origin,
  SubmissionStatus,
} from './dating.constants.js';

export class CreateSubmissionDto extends TurnstileInput {
  @ApiProperty({ enum: LOCALES }) @IsIn(LOCALES as unknown as string[]) locale!: string;
}

export class ProfileDto {
  @ApiProperty({ enum: LOCALES }) @IsIn(LOCALES as unknown as string[]) locale!: string;
  @ApiProperty({ enum: Origin }) @IsEnum(Origin) origin!: Origin;
  @ApiProperty({ minLength: 2, maxLength: 80 })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  fullName!: string;
  @ApiProperty({ enum: Gender }) @IsEnum(Gender) gender!: Gender;
  @ApiProperty({ enum: Gender }) @IsEnum(Gender) seeking!: Gender;
  @ApiProperty({ minLength: 2, maxLength: 40 })
  @IsString()
  @MinLength(2)
  @MaxLength(40)
  nickname!: string;
  @ApiProperty() @IsInt() @Min(1900) birthYear!: number;
  @ApiProperty() @IsString() @MaxLength(40) province!: string;
  @ApiProperty({ maxLength: 500 }) @IsString() @MaxLength(500) bio!: string;
  @ApiProperty() @IsBoolean() needsFinancialBackground!: boolean;
  @ApiProperty({ enum: Intimacy }) @IsEnum(Intimacy) intimacy!: Intimacy;
  @ApiProperty() @IsEmail() @MaxLength(254) email!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9 ()-]{7,20}$/)
  phone?: string;
}

export class ConfirmDto {
  @ApiProperty() @Equals(true) accepted!: boolean;
}

export class UpdateSubmissionDto {
  @ApiPropertyOptional({ enum: [SubmissionStatus.Approved, SubmissionStatus.Rejected] })
  @IsOptional()
  @IsIn([SubmissionStatus.Approved, SubmissionStatus.Rejected])
  status?: SubmissionStatus.Approved | SubmissionStatus.Rejected;
  @ApiPropertyOptional({ maxLength: 1000 }) @IsOptional() @IsString() @MaxLength(1000) adminNote?: string;
  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}

export class CreateMatchDto {
  @ApiProperty() @IsString() @MaxLength(60) aId!: string;
  @ApiProperty() @IsString() @MaxLength(60) bId!: string;
  @ApiPropertyOptional({ maxLength: 500 }) @IsOptional() @IsString() @MaxLength(500) note?: string;
}

export class UpdateSettingsDto {
  @ApiProperty({ minimum: MIN_MATCHING_FEE_VND, maximum: MAX_MATCHING_FEE_VND })
  @IsInt()
  @Min(MIN_MATCHING_FEE_VND)
  @Max(MAX_MATCHING_FEE_VND)
  matchingFeeVnd!: number;
  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}
