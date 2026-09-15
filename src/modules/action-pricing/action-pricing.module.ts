import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { UsersModule } from '../users/users.module.js';
import {
  ActionDefinition,
  ActionDefinitionSchema,
  ActionPrice,
  ActionPriceSchema,
  CreditAccount,
  CreditAccountSchema,
  CreditLedger,
  CreditLedgerSchema,
} from './action-pricing.schema.js';
import { ActionPricingService } from './action-pricing.service.js';
@Module({
  imports: [
    UsersModule,
    MongooseModule.forFeature([
      { name: ActionDefinition.name, schema: ActionDefinitionSchema },
      { name: ActionPrice.name, schema: ActionPriceSchema },
      { name: CreditAccount.name, schema: CreditAccountSchema },
      { name: CreditLedger.name, schema: CreditLedgerSchema },
    ]),
  ],
  providers: [ActionPricingService],
  exports: [ActionPricingService],
})
export class ActionPricingModule {}
