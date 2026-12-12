import { Body, Controller, NotFoundException, Post, UseGuards } from '@nestjs/common';
import { IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiTags } from '@nestjs/swagger';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { AuthenticatedPrincipal, Principal } from '../../common/request-context.js';
import { User } from '../users/user.schema.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CsrfGuard } from '../auth/csrf.guard.js';
import { LegalConsent } from './legal-consent.schema.js';
class ConsentDto {
  @ApiProperty() @IsString() @MaxLength(64) documentType!: string;
  @ApiProperty() @IsString() @MaxLength(64) version!: string;
}
@ApiTags('legal')
@Controller('legal/consents')
@UseGuards(AuthGuard, CsrfGuard)
export class LegalController {
  constructor(
    @InjectModel(LegalConsent.name) private consents: Model<LegalConsent>,
    @InjectModel(User.name) private users: Model<User>,
  ) {}
  @Post() async accept(@Principal() p: AuthenticatedPrincipal, @Body() dto: ConsentDto) {
    const user = await this.users.findOne({ publicId: p.userId }).lean();
    if (!user) throw new NotFoundException();
    await this.consents.updateOne(
      { userId: user._id, documentType: dto.documentType, version: dto.version },
      { $setOnInsert: { acceptedAt: new Date(), metadata: {} } },
      { upsert: true },
    );
    return { accepted: true };
  }
}
