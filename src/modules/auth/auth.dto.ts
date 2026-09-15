import { Equals, IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SignupDto {
  @ApiProperty() @IsEmail() email!: string;
  @ApiProperty({ minLength: 12, maxLength: 128, writeOnly: true })
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;
  @ApiProperty({ minLength: 1, maxLength: 80 })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;
  @ApiProperty({ description: 'The user explicitly accepted the current terms.' })
  @Equals(true)
  acceptTerms!: boolean;
  @ApiPropertyOptional({ writeOnly: true }) @IsOptional() @IsString() turnstileToken?: string;
}

export class LoginDto {
  @ApiProperty() @IsEmail() email!: string;
  @ApiProperty({ writeOnly: true }) @IsString() password!: string;
  @ApiPropertyOptional({ writeOnly: true }) @IsOptional() @IsString() turnstileToken?: string;
}

export class RefreshDto {}

export class ForgotPasswordDto {
  @ApiProperty() @IsEmail() email!: string;
  @ApiPropertyOptional({ writeOnly: true }) @IsOptional() @IsString() turnstileToken?: string;
}

export class ResetPasswordDto {
  @ApiProperty({ writeOnly: true }) @IsString() token!: string;
  @ApiProperty({ minLength: 12, maxLength: 128, writeOnly: true })
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;
}

export class VerifyEmailDto {
  @ApiProperty({ writeOnly: true }) @IsString() token!: string;
}

export class ChangePasswordDto {
  @ApiProperty({ writeOnly: true }) @IsString() currentPassword!: string;
  @ApiProperty({ minLength: 12, maxLength: 128, writeOnly: true })
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  newPassword!: string;
}

export class UpdateProfileDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: 80 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name?: string;
  /** @deprecated Compatibility input for pre-web-contract clients. */
  @ApiPropertyOptional({ minLength: 1, maxLength: 80, deprecated: true })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  displayName?: string;
}

export class DeleteAccountDto {
  @ApiProperty({ enum: ['DELETE'] }) @IsString() @Equals('DELETE') confirmation!: string;
}
