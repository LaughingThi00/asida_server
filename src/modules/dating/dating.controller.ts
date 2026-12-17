import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiConsumes, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { authCookieOptions } from '../../config/cookies.js';
import { CsrfGuard } from '../auth/csrf.guard.js';
import { RateLimit } from '../rate-limit/rate-limit.guard.js';
import { Turnstile, TurnstileGuard } from '../turnstile/turnstile.guard.js';
import { SUBMISSION_COOKIE, SUBMISSION_COOKIE_MAX_AGE_SECONDS } from './dating.constants.js';
import { ConfirmDto, CreateSubmissionDto, ProfileDto } from './dating.dto.js';
import { DatingService } from './dating.service.js';

const cookieOf = (req: FastifyRequest) => req.cookies?.[SUBMISSION_COOKIE];

@ApiTags('dating')
@Controller('dating')
export class DatingController {
  constructor(private readonly dating: DatingService) {}

  @Get('meta')
  @RateLimit({ category: 'dating-meta', limit: 120, windowSeconds: 60 })
  meta() {
    return this.dating.meta();
  }

  @Post('submissions')
  @RateLimit({ category: 'dating-create', limit: 20, windowSeconds: 3600 })
  @Turnstile('submission')
  @UseGuards(CsrfGuard, TurnstileGuard)
  async create(@Body() dto: CreateSubmissionDto, @Res({ passthrough: true }) reply: FastifyReply) {
    const result = await this.dating.create(dto.locale);
    reply.setCookie(
      SUBMISSION_COOKIE,
      result.cookie,
      authCookieOptions(SUBMISSION_COOKIE_MAX_AGE_SECONDS),
    );
    return result.view;
  }

  @Get('me')
  async me(@Req() req: FastifyRequest) {
    const sub = await this.dating.authenticate(cookieOf(req));
    return { submission: sub ? await this.dating.guestView(sub) : null };
  }

  @Put('me/profile')
  @UseGuards(CsrfGuard)
  async profile(@Req() req: FastifyRequest, @Body() dto: ProfileDto) {
    return this.dating.saveProfile(await this.dating.require(cookieOf(req)), dto);
  }

  @Put('me/photos/:slot')
  @ApiConsumes('multipart/form-data')
  @RateLimit({ category: 'dating-photo', limit: 40, windowSeconds: 3600 })
  @UseGuards(CsrfGuard)
  async photo(@Req() req: FastifyRequest, @Param('slot', ParseIntPipe) slot: number) {
    const sub = await this.dating.require(cookieOf(req));
    const file = await req.file();
    if (!file) throw new BadRequestException('File is required');
    return this.dating.uploadPhoto(sub, slot, file);
  }

  @Get('me/photos/:mediaId')
  @ApiProduces('image/jpeg', 'image/png', 'image/webp')
  async photoContent(
    @Req() req: FastifyRequest,
    @Param('mediaId') mediaId: string,
    @Res() reply: FastifyReply,
  ) {
    const sub = await this.dating.require(cookieOf(req));
    return this.dating.streamPhoto(sub, mediaId, req.headers.range, reply);
  }

  @Post('me/confirm')
  @HttpCode(200)
  @UseGuards(CsrfGuard)
  async confirm(@Req() req: FastifyRequest, @Body() _dto: ConfirmDto) {
    void _dto;
    return this.dating.confirm(await this.dating.require(cookieOf(req)));
  }

  @Post('me/checkout')
  @HttpCode(200)
  @RateLimit({ category: 'dating-checkout', limit: 20, windowSeconds: 3600 })
  @UseGuards(CsrfGuard)
  async checkout(@Req() req: FastifyRequest) {
    return this.dating.checkout(await this.dating.require(cookieOf(req)));
  }

  @Get('me/payment/qr')
  @ApiProduces('image/png')
  async qr(@Req() req: FastifyRequest, @Res() reply: FastifyReply) {
    return this.dating.qr(await this.dating.require(cookieOf(req)), reply);
  }
}
