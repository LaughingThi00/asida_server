import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiProduces, ApiTags } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { AuthenticatedPrincipal, Principal } from '../../common/request-context.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CsrfGuard } from '../auth/csrf.guard.js';
import { PermissionsGuard } from '../authorization/permissions.guard.js';
import { RequirePermissions } from '../authorization/permissions.js';
import { CreateMatchDto, UpdateSettingsDto, UpdateSubmissionDto } from './dating.dto.js';
import { DatingService } from './dating.service.js';

@ApiTags('admin')
@Controller('admin/dating')
@UseGuards(AuthGuard, PermissionsGuard)
export class DatingAdminController {
  constructor(private readonly dating: DatingService) {}

  @Get('overview')
  @RequirePermissions('dating.read')
  overview() {
    return this.dating.overview();
  }

  @Get('submissions')
  @RequirePermissions('dating.read')
  list(
    @Query('status') status?: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('origin') origin?: string,
  ) {
    return this.dating.list({
      ...(status ? { status } : {}),
      ...(q ? { q } : {}),
      ...(page ? { page } : {}),
      ...(origin ? { origin } : {}),
    });
  }

  @Get('submissions/:id')
  @RequirePermissions('dating.read')
  detail(@Param('id') id: string) {
    return this.dating.detail(id);
  }

  @Post('submissions/:id/seen')
  @HttpCode(200)
  @RequirePermissions('dating.read')
  @UseGuards(CsrfGuard)
  seen(@Param('id') id: string) {
    return this.dating.markSeen(id);
  }

  @Patch('submissions/:id')
  @RequirePermissions('dating.manage')
  @UseGuards(CsrfGuard)
  review(
    @Principal() principal: AuthenticatedPrincipal,
    @Param('id') id: string,
    @Body() dto: UpdateSubmissionDto,
  ) {
    return this.dating.review(principal.userId, id, dto);
  }

  @Get('submissions/:id/photos/:mediaId')
  @ApiProduces('image/jpeg', 'image/png', 'image/webp')
  @RequirePermissions('dating.read')
  photo(
    @Param('id') id: string,
    @Param('mediaId') mediaId: string,
    @Req() req: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    return this.dating.adminPhoto(id, mediaId, req.headers.range, reply);
  }

  @Get('submissions/:id/candidates')
  @RequirePermissions('dating.read')
  candidates(@Param('id') id: string) {
    return this.dating.candidates(id);
  }

  @Get('matches')
  @RequirePermissions('dating.read')
  matches(@Query('page') page?: string) {
    return this.dating.listMatches(Number.parseInt(page ?? '1', 10) || 1);
  }

  @Post('matches')
  @RequirePermissions('dating.manage')
  @UseGuards(CsrfGuard)
  createMatch(@Principal() principal: AuthenticatedPrincipal, @Body() dto: CreateMatchDto) {
    return this.dating.createMatch(principal.userId, dto.aId, dto.bId, dto.note);
  }

  @Post('matches/:id/resend')
  @HttpCode(200)
  @RequirePermissions('dating.manage')
  @UseGuards(CsrfGuard)
  resend(@Principal() principal: AuthenticatedPrincipal, @Param('id') id: string) {
    return this.dating.resendMatch(principal.userId, id);
  }

  @Get('settings')
  @RequirePermissions('dating.read')
  async settings() {
    return { matchingFeeVnd: await this.dating.fee() };
  }

  @Put('settings')
  @RequirePermissions('dating.manage')
  @UseGuards(CsrfGuard)
  updateSettings(@Principal() principal: AuthenticatedPrincipal, @Body() dto: UpdateSettingsDto) {
    return this.dating.setFee(principal.userId, dto.matchingFeeVnd, dto.reason);
  }
}
