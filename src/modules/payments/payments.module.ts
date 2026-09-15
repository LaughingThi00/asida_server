import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module.js';
import { UsersModule } from '../users/users.module.js';
import { PlansModule } from '../plans/plans.module.js';
import { EntitlementsModule } from '../entitlements/entitlements.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import {
  PaymentOrder,
  PaymentOrderSchema,
  PaymentTransaction,
  PaymentTransactionSchema,
  Subscription,
  SubscriptionSchema,
} from './payment.schema.js';
import { Pay2sAdapter } from './pay2s.adapter.js';
import { PaddleAdapter } from './paddle.adapter.js';
import { PaymentsController } from './payments.controller.js';
import { PaymentsGateway } from './payments.gateway.js';
import { PaymentsService } from './payments.service.js';
@Module({
  imports: [
    AuthModule,
    UsersModule,
    PlansModule,
    EntitlementsModule,
    NotificationsModule,
    MongooseModule.forFeature([
      { name: PaymentOrder.name, schema: PaymentOrderSchema },
      { name: PaymentTransaction.name, schema: PaymentTransactionSchema },
      { name: Subscription.name, schema: SubscriptionSchema },
    ]),
  ],
  controllers: [PaymentsController],
  providers: [Pay2sAdapter, PaddleAdapter, PaymentsService, PaymentsGateway],
  exports: [Pay2sAdapter, PaddleAdapter, PaymentsService],
})
export class PaymentsModule {}
