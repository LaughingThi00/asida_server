import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module.js';
import { UsersModule } from '../users/users.module.js';
import { Plan, PlanSchema } from '../plans/plan.schema.js';
import { EntitlementGrant, EntitlementGrantSchema } from './entitlement.schema.js';
import { EntitlementsController } from './entitlements.controller.js';
import { EntitlementsService } from './entitlements.service.js';
@Module({
  imports: [
    AuthModule,
    UsersModule,
    MongooseModule.forFeature([
      { name: EntitlementGrant.name, schema: EntitlementGrantSchema },
      { name: Plan.name, schema: PlanSchema },
    ]),
  ],
  controllers: [EntitlementsController],
  providers: [EntitlementsService],
  exports: [EntitlementsService],
})
export class EntitlementsModule {}
