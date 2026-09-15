import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { IsString, Matches, MaxLength } from 'class-validator';
import { ApiProperty, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard.js';
import { CsrfGuard } from '../auth/csrf.guard.js';
import { PermissionsGuard } from '../authorization/permissions.guard.js';
import { RequirePermissions } from '../authorization/permissions.js';
import { AuthenticatedPrincipal, Principal } from '../../common/request-context.js';
import { seedableConfigKeys } from '../../config/config.js';
import { ConfigManagerService } from './config-manager.service.js';
import { AuditService } from '../audit/audit.service.js';
class UpdateConfigDto {
  @ApiProperty() @IsString() @Matches(/^[A-Z0-9_]+$/) key!: string;
  @ApiProperty({ writeOnly: true, maxLength: 20000 }) @IsString() @MaxLength(20000) value!: string;
  @ApiProperty({ maxLength: 500 }) @IsString() @MaxLength(500) reason!: string;
}
@ApiTags('admin')
@Controller('admin/config')
@UseGuards(AuthGuard, PermissionsGuard)
@RequirePermissions('config.manage')
export class ConfigManagerController {
  constructor(
    private config: ConfigManagerService,
    private audit: AuditService,
  ) {}
  @Get() async list() {
    return Promise.all(
      seedableConfigKeys.map(async (key) => {
        const value = await this.config.get(key);
        return {
          key,
          configured: Boolean(value),
          value: value ? this.config.mask(key, value) : undefined,
        };
      }),
    );
  }
  @Put() @UseGuards(CsrfGuard) async update(
    @Principal() p: AuthenticatedPrincipal,
    @Body() dto: UpdateConfigDto,
  ) {
    await this.config.set(dto.key, dto.value, p.userId);
    await this.audit.append({
      actorId: p.userId,
      action: 'config.update',
      targetType: 'runtime_config',
      targetId: dto.key,
      reason: dto.reason,
      metadata: { configured: true },
    });
    return { updated: true };
  }
}
