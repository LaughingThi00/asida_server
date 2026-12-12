import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse, ApiProperty, ApiQuery, ApiTags } from '@nestjs/swagger';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { IsArray, IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import type { Connection, Model } from 'mongoose';
import { AuthenticatedPrincipal, Principal } from '../../common/request-context.js';
import { RedisService } from '../../infrastructure/redis.service.js';
import { AuditService } from '../audit/audit.service.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CsrfGuard } from '../auth/csrf.guard.js';
import { PermissionsGuard } from '../authorization/permissions.guard.js';
import { RequirePermissions } from '../authorization/permissions.js';
import { ConfigManagerService } from '../config-manager/config-manager.service.js';
import { JobsService } from '../jobs/jobs.service.js';
import { PaymentOrder } from '../payments/payment.schema.js';
import { Report } from '../reports/report.schema.js';
import { User } from '../users/user.schema.js';
import { WebhookEvent } from '../webhooks/webhook-event.schema.js';
import { AdminOverview, AdminUser, AdminUserPage } from '../../contracts/web-contract.dto.js';

class UpdateAccessDto {
  @ApiProperty({ type: [String] }) @IsArray() @IsString({ each: true }) roles!: string[];
  @ApiProperty({ type: [String] }) @IsArray() @IsString({ each: true }) permissions!: string[];
  @ApiProperty() @IsString() @MaxLength(500) reason!: string;
}

class UpdateUserStatusDto {
  @ApiProperty({ enum: ['active', 'suspended'] })
  @IsIn(['active', 'suspended'])
  status!: 'active' | 'suspended';
  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}

@ApiTags('admin')
@Controller('admin')
@UseGuards(AuthGuard, PermissionsGuard)
export class AdminController {
  constructor(
    @InjectModel(User.name) private readonly users: Model<User>,
    @InjectModel(PaymentOrder.name) private readonly payments: Model<PaymentOrder>,
    @InjectModel(Report.name) private readonly reports: Model<Report>,
    @InjectModel(WebhookEvent.name) private readonly webhooks: Model<WebhookEvent>,
    @InjectConnection() private readonly mongo: Connection,
    private readonly redis: RedisService,
    private readonly config: ConfigManagerService,
    private readonly audit: AuditService,
    private readonly jobs: JobsService,
  ) {}

  @Get('overview')
  @ApiOkResponse({ type: AdminOverview })
  @RequirePermissions('user.read')
  async overview() {
    const [openReports, failedWebhooks, activeUsers, health] = await Promise.all([
      this.reports.countDocuments({ status: { $in: ['open', 'reviewing'] } }),
      this.webhooks.countDocuments({ status: 'failed' }),
      this.users.countDocuments({ status: { $ne: 'suspended' }, deletedAt: { $exists: false } }),
      this.basicHealth(),
    ]);
    return {
      openReports,
      failedWebhooks,
      activeUsers,
      integrationHealth: health.mongo && health.redis ? 'healthy' : 'degraded',
    };
  }

  @Get('users')
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'query', required: false, type: String })
  @ApiOkResponse({ type: AdminUserPage })
  @RequirePermissions('user.read')
  async usersList(@Query('page') page?: string, @Query('query') query?: string) {
    const safePage = Math.max(1, Number.parseInt(page ?? '1', 10) || 1);
    const filter = {
      deletedAt: { $exists: false },
      ...(query
        ? {
            $or: [
              { email: { $regex: this.escapeRegex(query), $options: 'i' } },
              { displayName: { $regex: this.escapeRegex(query), $options: 'i' } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.users
        .find(filter)
        .select('publicId email displayName status createdAt')
        .sort({ createdAt: -1 })
        .skip((safePage - 1) * 50)
        .limit(50)
        .lean(),
      this.users.countDocuments(filter),
    ]);
    return { items: items.map((user) => this.userView(user)), page: safePage, total };
  }

  @Get('users/:userId')
  @ApiOkResponse({ type: AdminUser })
  @RequirePermissions('user.read')
  async user(@Param('userId') userId: string) {
    const user = await this.users
      .findOne({ publicId: userId, deletedAt: { $exists: false } })
      .select('publicId email displayName status createdAt')
      .lean();
    if (!user) throw new NotFoundException();
    return this.userView(user);
  }

  @Patch('users/:userId')
  @ApiOkResponse({ type: AdminUser })
  @RequirePermissions('user.manage')
  @UseGuards(CsrfGuard)
  async status(
    @Principal() principal: AuthenticatedPrincipal,
    @Param('userId') userId: string,
    @Body() dto: UpdateUserStatusDto,
  ) {
    const before = await this.users.findOne({ publicId: userId }).select('status').lean();
    const user = await this.users
      .findOneAndUpdate(
        { publicId: userId },
        { $set: { status: dto.status } },
        { returnDocument: 'after' },
      )
      .select('publicId email displayName status createdAt')
      .lean();
    if (!user) throw new NotFoundException();
    await this.audit.append({
      actorId: principal.userId,
      action: 'user.status.update',
      targetType: 'user',
      targetId: userId,
      reason: dto.reason,
      metadata: { before: before?.status, after: dto.status },
    });
    return this.userView(user);
  }

  @Patch('users/:id/access')
  @RequirePermissions('role.manage')
  @UseGuards(CsrfGuard)
  async access(
    @Principal() principal: AuthenticatedPrincipal,
    @Param('id') id: string,
    @Body() dto: UpdateAccessDto,
  ) {
    const before = await this.users.findOne({ publicId: id }).select('roles permissions').lean();
    await this.users.updateOne(
      { publicId: id },
      { $set: { roles: [...new Set(dto.roles)], permissions: [...new Set(dto.permissions)] } },
    );
    await this.audit.append({
      actorId: principal.userId,
      action: 'user.access.update',
      targetType: 'user',
      targetId: id,
      reason: dto.reason,
      metadata: { before, after: { roles: dto.roles, permissions: dto.permissions } },
    });
    return { updated: true };
  }

  @Get('payments')
  @RequirePermissions('payment.read')
  paymentsList(@Query('cursor') cursor?: string) {
    return this.payments
      .find(cursor ? { publicId: { $gt: cursor } } : {})
      .select('-userId -metadata')
      .sort({ publicId: 1 })
      .limit(50)
      .lean();
  }

  @Get('audit')
  @RequirePermissions('audit.read')
  auditList() {
    return this.audit.list(50);
  }

  @Get('integration-health')
  @RequirePermissions('system.health.read')
  async health() {
    const basic = await this.basicHealth();
    const configured = async (...keys: string[]) =>
      (await Promise.all(keys.map((key) => this.config.get(key)))).every(Boolean);
    let queues: Record<string, unknown> = {};
    try {
      queues = await this.jobs.health();
    } catch {
      queues = { status: 'unavailable' };
    }
    return {
      ...basic,
      gcs: await configured('GCS_PROJECT_ID', 'GCS_BUCKET', 'GCS_CREDENTIALS_JSON'),
      paddle: await configured('PADDLE_API_KEY', 'PADDLE_WEBHOOK_SECRET'),
      pay2s: await configured('PAY2S_WEBHOOK_TOKEN', 'PAY2S_BANK_BIN', 'PAY2S_ACCOUNT_NUMBER'),
      mail: await configured('MAIL_PROVIDER'),
      turnstile:
        process.env.TURNSTILE_MODE === 'enabled' &&
        (await configured('TURNSTILE_SECRET_KEY', 'TURNSTILE_EXPECTED_HOSTNAMES')),
      queues,
    };
  }

  private async basicHealth() {
    let redis = false;
    try {
      await this.redis.connect();
      redis = (await this.redis.client.ping()) === 'PONG';
    } catch {}
    return { mongo: this.mongo.readyState === 1, redis };
  }

  private userView(user: {
    publicId: string;
    email: string;
    displayName?: string;
    status?: string;
    createdAt?: Date;
  }) {
    return {
      id: user.publicId,
      email: user.email,
      name: user.displayName ?? user.email.split('@')[0],
      status: user.status ?? 'active',
      createdAt: user.createdAt ?? new Date(),
    };
  }

  private escapeRegex(value: string): string {
    return value.slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}
