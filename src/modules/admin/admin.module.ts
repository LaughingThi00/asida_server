import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module.js';
import { UsersModule } from '../users/users.module.js';
import { ConfigManagerModule } from '../config-manager/config-manager.module.js';
import { ConfigManagerController } from '../config-manager/config-manager.controller.js';
import { PermissionsGuard } from '../authorization/permissions.guard.js';
import { PaymentOrder, PaymentOrderSchema } from '../payments/payment.schema.js';
import { Report, ReportSchema } from '../reports/report.schema.js';
import { WebhookEvent, WebhookEventSchema } from '../webhooks/webhook-event.schema.js';
import { AdminController } from './admin.controller.js';
@Module({
  imports: [
    AuthModule,
    UsersModule,
    ConfigManagerModule,
    MongooseModule.forFeature([
      { name: PaymentOrder.name, schema: PaymentOrderSchema },
      { name: Report.name, schema: ReportSchema },
      { name: WebhookEvent.name, schema: WebhookEventSchema },
    ]),
  ],
  controllers: [ConfigManagerController, AdminController],
  providers: [PermissionsGuard],
})
export class AdminModule {}
