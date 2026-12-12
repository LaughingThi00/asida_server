import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { IsIn, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiTags } from '@nestjs/swagger';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { AuthenticatedPrincipal, Principal } from '../../common/request-context.js';
import { User } from '../users/user.schema.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CsrfGuard } from '../auth/csrf.guard.js';
import { PermissionsGuard } from '../authorization/permissions.guard.js';
import { RequirePermissions } from '../authorization/permissions.js';
import { AuditService } from '../audit/audit.service.js';
import { Report } from './report.schema.js';
class CreateReportDto {
  @ApiProperty() @IsString() @MaxLength(64) targetType!: string;
  @ApiProperty() @IsString() @MaxLength(128) targetId!: string;
  @ApiProperty() @IsString() @MaxLength(64) reason!: string;
  @ApiProperty() @IsString() @MaxLength(2000) details!: string;
}
class ResolveReportDto {
  @ApiProperty({ enum: ['resolved', 'rejected'] }) @IsIn(['resolved', 'rejected']) status!: string;
  @ApiProperty() @IsString() @MaxLength(1000) resolution!: string;
}
@ApiTags('reports')
@Controller('reports')
@UseGuards(AuthGuard)
export class ReportsController {
  constructor(
    @InjectModel(Report.name) private reports: Model<Report>,
    @InjectModel(User.name) private users: Model<User>,
    private audit: AuditService,
  ) {}
  @Post() @UseGuards(CsrfGuard) async create(
    @Principal() p: AuthenticatedPrincipal,
    @Body() dto: CreateReportDto,
  ) {
    const user = await this.users.findOne({ publicId: p.userId }).lean();
    if (!user) throw new NotFoundException();
    const report = await this.reports.create({ ...dto, reporterUserId: user._id });
    return { id: report.publicId, status: report.status };
  }
  @Get('admin/queue') @UseGuards(PermissionsGuard) @RequirePermissions('report.manage') queue() {
    return this.reports
      .find({ status: { $in: ['open', 'reviewing'] } })
      .select('-reporterUserId')
      .sort({ createdAt: 1 })
      .limit(100)
      .lean();
  }
  @Patch('admin/:id')
  @UseGuards(CsrfGuard, PermissionsGuard)
  @RequirePermissions('report.manage')
  async resolve(
    @Principal() p: AuthenticatedPrincipal,
    @Param('id') id: string,
    @Body() dto: ResolveReportDto,
  ) {
    await this.reports.updateOne(
      { publicId: id },
      { $set: { status: dto.status, resolution: dto.resolution, moderatorId: p.userId } },
    );
    await this.audit.append({
      actorId: p.userId,
      action: 'report.resolve',
      targetType: 'report',
      targetId: id,
      metadata: { status: dto.status },
    });
    return { updated: true };
  }
}
