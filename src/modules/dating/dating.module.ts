import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module.js';
import { PermissionsGuard } from '../authorization/permissions.guard.js';
import { MediaModule } from '../media/media.module.js';
import { PaymentOrder, PaymentOrderSchema } from '../payments/payment.schema.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { DatingAdminController } from './dating-admin.controller.js';
import { DatingController } from './dating.controller.js';
import { DatingMatch, DatingMatchSchema, DatingSubmission, DatingSubmissionSchema } from './dating.schema.js';
import { DatingService } from './dating.service.js';

@Module({
  imports: [
    AuthModule,
    MediaModule,
    PaymentsModule,
    MongooseModule.forFeature([
      { name: DatingSubmission.name, schema: DatingSubmissionSchema },
      { name: DatingMatch.name, schema: DatingMatchSchema },
      { name: PaymentOrder.name, schema: PaymentOrderSchema },
    ]),
  ],
  controllers: [DatingController, DatingAdminController],
  providers: [DatingService, PermissionsGuard],
})
export class DatingModule {}
