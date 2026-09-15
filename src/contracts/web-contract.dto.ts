import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ApiProblem {
  @ApiProperty() status!: number;
  @ApiProperty() title!: string;
  @ApiPropertyOptional() detail?: string;
  @ApiPropertyOptional() code?: string;
  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { type: 'array', items: { type: 'string' } },
  })
  fieldErrors?: Record<string, string[]>;
}

export class CsrfToken {
  @ApiProperty() csrfToken!: string;
}

export class User {
  @ApiProperty() id!: string;
  @ApiProperty({ format: 'email' }) email!: string;
  @ApiProperty() name!: string;
  @ApiPropertyOptional() avatarMediaId?: string;
}

export class Session {
  @ApiProperty({ type: User }) user!: User;
  @ApiProperty() isAdmin!: boolean;
  @ApiProperty({ type: [String] }) permissions!: string[];
  @ApiPropertyOptional() activeOrganizationId?: string;
}

export class AuthSession {
  @ApiProperty() id!: string;
  @ApiProperty({ format: 'date-time' }) createdAt!: Date;
  @ApiProperty({ format: 'date-time' }) lastSeenAt!: Date;
  @ApiProperty() current!: boolean;
  @ApiPropertyOptional() device?: string;
  @ApiPropertyOptional() location?: string;
}

export class Entitlement {
  @ApiProperty() key!: string;
  @ApiProperty() enabled!: boolean;
  @ApiPropertyOptional() limit?: number;
  @ApiPropertyOptional() used?: number;
  @ApiPropertyOptional() actionCost?: number;
}

export class EntitlementSnapshot {
  @ApiProperty() planName!: string;
  @ApiProperty({ type: [Entitlement] }) entitlements!: Entitlement[];
}

export class Media {
  @ApiProperty() mediaId!: string;
  @ApiProperty({ enum: ['image', 'video'] }) kind!: 'image' | 'video';
  @ApiProperty({ enum: ['ready', 'processing', 'failed'] })
  status!: 'ready' | 'processing' | 'failed';
}

export class Notification {
  @ApiProperty() id!: string;
  @ApiProperty() title!: string;
  @ApiProperty() body!: string;
  @ApiProperty() read!: boolean;
  @ApiProperty({ format: 'date-time' }) createdAt!: Date;
  @ApiPropertyOptional() href?: string;
}

export class NotificationPage {
  @ApiProperty({ type: [Notification] }) items!: Notification[];
  @ApiProperty() page!: number;
  @ApiProperty() total!: number;
}

export class NotificationPreferences {
  @ApiProperty() emailProduct!: boolean;
  @ApiProperty() emailSecurity!: boolean;
  @ApiProperty() inApp!: boolean;
}

export class AdminOverview {
  @ApiProperty() openReports!: number;
  @ApiProperty() failedWebhooks!: number;
  @ApiProperty() activeUsers!: number;
  @ApiProperty({ enum: ['healthy', 'degraded', 'down'] })
  integrationHealth!: 'healthy' | 'degraded' | 'down';
}

export class AdminUser {
  @ApiProperty() id!: string;
  @ApiProperty({ format: 'email' }) email!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ enum: ['active', 'suspended', 'pending'] })
  status!: 'active' | 'suspended' | 'pending';
  @ApiProperty({ format: 'date-time' }) createdAt!: Date;
}

export class AdminUserPage {
  @ApiProperty({ type: [AdminUser] }) items!: AdminUser[];
  @ApiProperty() page!: number;
  @ApiProperty() total!: number;
}
