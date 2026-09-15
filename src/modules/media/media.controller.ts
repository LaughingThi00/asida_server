import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiConsumes, ApiCreatedResponse, ApiOkResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { AuthenticatedPrincipal, Principal } from '../../common/request-context.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CsrfGuard } from '../auth/csrf.guard.js';
import { RateLimit } from '../rate-limit/rate-limit.guard.js';
import { MediaService } from './media.service.js';
import { Media } from '../../contracts/web-contract.dto.js';

@ApiTags('media')
@Controller('media')
@UseGuards(AuthGuard)
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Post()
  @ApiConsumes('multipart/form-data')
  @ApiQuery({ name: 'purpose', required: false, type: String })
  @ApiCreatedResponse({ type: Media })
  @RateLimit({ category: 'media', limit: 20, windowSeconds: 3600 })
  @UseGuards(CsrfGuard)
  async upload(
    @Principal() principal: AuthenticatedPrincipal,
    @Query('purpose') purpose: string | undefined,
    @Req() request: FastifyRequest,
  ) {
    const normalizedPurpose = purpose ?? 'account_media';
    this.validatePurpose(normalizedPurpose);
    const file = await request.file();
    if (!file) throw new BadRequestException('File is required');
    return this.media.upload(principal.userId, normalizedPurpose, file);
  }

  @Put(':mediaId')
  @ApiConsumes('multipart/form-data')
  @ApiOkResponse({ type: Media })
  @RateLimit({ category: 'media', limit: 20, windowSeconds: 3600 })
  @UseGuards(CsrfGuard)
  async replace(
    @Principal() principal: AuthenticatedPrincipal,
    @Param('mediaId') mediaId: string,
    @Req() request: FastifyRequest,
  ) {
    const file = await request.file();
    if (!file) throw new BadRequestException('File is required');
    return this.media.replace(principal.userId, mediaId, file);
  }

  @Get(':mediaId/content')
  content(
    @Principal() principal: AuthenticatedPrincipal,
    @Param('mediaId') mediaId: string,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    return this.media.stream(principal.userId, mediaId, request.headers.range, reply);
  }

  @Get(':mediaId')
  contentCompatibility(
    @Principal() principal: AuthenticatedPrincipal,
    @Param('mediaId') mediaId: string,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    return this.media.stream(principal.userId, mediaId, request.headers.range, reply);
  }

  @Delete(':mediaId')
  @UseGuards(CsrfGuard)
  remove(@Principal() principal: AuthenticatedPrincipal, @Param('mediaId') mediaId: string) {
    return this.media.remove(principal.userId, mediaId);
  }

  private validatePurpose(purpose: string): void {
    if (!/^[a-z][a-z0-9_-]{1,31}$/.test(purpose)) {
      throw new BadRequestException('Invalid purpose');
    }
  }
}
