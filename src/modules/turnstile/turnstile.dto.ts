import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { TURNSTILE_TOKEN_MAX_LENGTH } from './turnstile.config.js';

export class TurnstileInput {
  @ApiPropertyOptional({
    writeOnly: true,
    minLength: 1,
    maxLength: TURNSTILE_TOKEN_MAX_LENGTH,
    description: 'Required when the server has Turnstile enabled.',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(TURNSTILE_TOKEN_MAX_LENGTH)
  turnstileToken?: string;
}
