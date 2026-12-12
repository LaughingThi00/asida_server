import { HttpException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, Model, Types } from 'mongoose';
import {
  ActionDefinition,
  ActionPrice,
  CreditAccount,
  CreditLedger,
} from './action-pricing.schema.js';
import { User } from '../users/user.schema.js';
@Injectable()
export class ActionPricingService {
  constructor(
    @InjectModel(ActionDefinition.name) private actions: Model<ActionDefinition>,
    @InjectModel(ActionPrice.name) private prices: Model<ActionPrice>,
    @InjectModel(CreditAccount.name) private accounts: Model<CreditAccount>,
    @InjectModel(CreditLedger.name) private ledger: Model<CreditLedger>,
    @InjectModel(User.name) private users: Model<User>,
    @InjectConnection() private connection: Connection,
  ) {}
  async consume(input: {
    userPublicId: string;
    actionKey: string;
    planId?: Types.ObjectId;
    idempotencyKey: string;
  }) {
    const existing = await this.ledger.findOne({ idempotencyKey: input.idempotencyKey }).lean();
    if (existing) return existing;
    const user = await this.users.findOne({ publicId: input.userPublicId }).lean();
    const action = await this.actions.findOne({ key: input.actionKey, active: true }).lean();
    if (!user || !action) throw new NotFoundException();
    const price = await this.prices
      .findOne({ actionId: action._id, planId: input.planId ?? null, active: true })
      .lean();
    if (!price) throw new NotFoundException('Action price not configured');
    return this.connection.transaction(async (session) => {
      const account = await this.accounts.findOneAndUpdate(
        { userId: user._id, balance: { $gte: price.credits } },
        { $inc: { balance: -price.credits } },
        { returnDocument: 'after', upsert: price.credits === 0, session },
      );
      if (!account) throw new HttpException('Insufficient credits', 402);
      return this.ledger
        .create(
          [
            {
              userId: user._id,
              delta: -price.credits,
              reason: 'action.consume',
              actionKey: action.key,
              idempotencyKey: input.idempotencyKey,
              balanceAfter: account.balance,
            },
          ],
          { session },
        )
        .then((rows) => rows[0]);
    });
  }
  async credit(userId: Types.ObjectId, amount: number, reason: string, idempotencyKey: string) {
    if (!Number.isSafeInteger(amount) || amount < 1) throw new Error('Invalid credit amount');
    return this.connection.transaction(async (session) => {
      const existing = await this.ledger.findOne({ idempotencyKey }).session(session);
      if (existing) return existing;
      const account = await this.accounts.findOneAndUpdate(
        { userId },
        { $inc: { balance: amount } },
        { upsert: true, returnDocument: 'after', session },
      );
      return this.ledger
        .create(
          [{ userId, delta: amount, reason, idempotencyKey, balanceAfter: account.balance }],
          { session },
        )
        .then((rows) => rows[0]);
    });
  }
}
