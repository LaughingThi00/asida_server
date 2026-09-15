import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { CsrfGuard } from '../auth/csrf.guard.js';
import { ConfigManagerService } from '../config-manager/config-manager.service.js';
import { MailService } from '../mail/mail.service.js';
import { RateLimit } from '../rate-limit/rate-limit.guard.js';
import { Turnstile, TurnstileGuard } from '../turnstile/turnstile.guard.js';

class ContactDto {
  @ApiProperty({ minLength: 2, maxLength: 80 })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;
  @ApiProperty() @IsEmail() email!: string;
  @ApiProperty({ minLength: 10, maxLength: 5000 })
  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  message!: string;
  @ApiPropertyOptional({ writeOnly: true }) @IsOptional() @IsString() turnstileToken?: string;
}

@ApiTags('contact')
@Controller('contact')
export class ContactController {
  constructor(
    private readonly config: ConfigManagerService,
    private readonly mail: MailService,
  ) {}

  @Post()
  @RateLimit({ category: 'contact', limit: 5, windowSeconds: 300 })
  @Turnstile('contact')
  @UseGuards(CsrfGuard, TurnstileGuard)
  async create(@Body() dto: ContactDto) {
    const recipient = await this.config.getRequired('SUPPORT_EMAIL');
    await this.mail.send({
      to: recipient,
      subject: `Contact request from ${dto.name}`,
      text: `From: ${dto.name} <${dto.email}>\n\n${dto.message}`,
    });
    return { accepted: true };
  }
}
