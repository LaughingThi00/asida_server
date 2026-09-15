import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Plan, PlanPrice, PlanPriceSchema, PlanSchema } from './plan.schema.js';
import { PlansController } from './plans.controller.js';
import { PlansService } from './plans.service.js';
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Plan.name, schema: PlanSchema },
      { name: PlanPrice.name, schema: PlanPriceSchema },
    ]),
  ],
  controllers: [PlansController],
  providers: [PlansService],
  exports: [PlansService],
})
export class PlansModule {}
