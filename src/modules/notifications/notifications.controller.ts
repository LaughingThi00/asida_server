import { Body, Controller, Get, Param, Patch, Query, Sse, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiProperty, ApiQuery, ApiTags } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';
import { AuthenticatedPrincipal, Principal } from '../../common/request-context.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CsrfGuard } from '../auth/csrf.guard.js';
import { NotificationsService } from './notifications.service.js';
import {
  Notification,
  NotificationPage,
  NotificationPreferences,
} from '../../contracts/web-contract.dto.js';

class ReadNotificationDto {
  @ApiProperty() @IsBoolean() read!: boolean;
}

class NotificationPreferencesDto {
  @ApiProperty() @IsBoolean() emailProduct!: boolean;
  @ApiProperty() @IsBoolean() emailSecurity!: boolean;
  @ApiProperty() @IsBoolean() inApp!: boolean;
}

@ApiTags('notifications')
@Controller('notifications')
@UseGuards(AuthGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiOkResponse({ type: NotificationPage })
  list(@Principal() principal: AuthenticatedPrincipal, @Query('page') page?: string) {
    return this.notifications.list(principal.userId, Number(page ?? 1));
  }

  @Get('preferences')
  @ApiOkResponse({ type: NotificationPreferences })
  preferences(@Principal() principal: AuthenticatedPrincipal) {
    return this.notifications.preferences(principal.userId);
  }

  @Patch('preferences')
  @ApiOkResponse({ type: NotificationPreferences })
  @UseGuards(CsrfGuard)
  updatePreferences(
    @Principal() principal: AuthenticatedPrincipal,
    @Body() dto: NotificationPreferencesDto,
  ) {
    return this.notifications.updatePreferences(principal.userId, dto);
  }

  @Patch(':notificationId')
  @ApiOkResponse({ type: Notification })
  @UseGuards(CsrfGuard)
  read(
    @Principal() principal: AuthenticatedPrincipal,
    @Param('notificationId') notificationId: string,
    @Body() dto: ReadNotificationDto,
  ) {
    return this.notifications.read(principal.userId, notificationId, dto.read);
  }

  @Patch(':notificationId/read')
  @ApiOkResponse({ type: Notification })
  @UseGuards(CsrfGuard)
  readCompatibility(
    @Principal() principal: AuthenticatedPrincipal,
    @Param('notificationId') notificationId: string,
  ) {
    return this.notifications.read(principal.userId, notificationId, true);
  }

  @Sse('events')
  events(@Principal() principal: AuthenticatedPrincipal) {
    return this.notifications.stream(principal.userId);
  }

  @Sse('stream')
  streamCompatibility(@Principal() principal: AuthenticatedPrincipal) {
    return this.notifications.stream(principal.userId);
  }
}
