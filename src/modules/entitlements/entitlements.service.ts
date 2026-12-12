import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
import { Plan } from '../plans/plan.schema.js';
import { User } from '../users/user.schema.js';
import { EntitlementGrant } from './entitlement.schema.js';

@Injectable()
export class EntitlementsService {
  constructor(
    @InjectModel(EntitlementGrant.name) private readonly grants: Model<EntitlementGrant>,
    @InjectModel(User.name) private readonly users: Model<User>,
    @InjectModel(Plan.name) private readonly plans: Model<Plan>,
  ) {}

  async provision(input: {
    userId: Types.ObjectId;
    planId: Types.ObjectId;
    paymentId: string;
    interval: string;
    values: Record<string, boolean | number | string>;
    paidAt: Date;
  }) {
    const duration =
      input.interval === 'year' ? 365 * 864e5 : input.interval === 'month' ? 30 * 864e5 : undefined;
    await this.grants.updateOne(
      { sourcePaymentId: input.paymentId },
      {
        $setOnInsert: {
          userId: input.userId,
          planId: input.planId,
          sourcePaymentId: input.paymentId,
          startsAt: input.paidAt,
          ...(duration ? { endsAt: new Date(input.paidAt.getTime() + duration) } : {}),
          values: input.values,
          active: true,
        },
      },
      { upsert: true },
    );
  }

  async can(userId: Types.ObjectId, key: string) {
    const now = new Date();
    const grants = await this.grants
      .find({
        userId,
        active: true,
        $or: [{ endsAt: { $exists: false } }, { endsAt: { $gt: now } }],
      })
      .select('values')
      .lean();
    return grants.some(
      (grant) =>
        grant.values[key] === true ||
        (typeof grant.values[key] === 'number' && grant.values[key] > 0),
    );
  }

  async snapshot(userPublicId: string) {
    const user = await this.users.findOne({ publicId: userPublicId }).lean();
    if (!user) return { planName: 'Free', entitlements: [] };
    const now = new Date();
    const grant = await this.grants
      .findOne({
        userId: user._id,
        active: true,
        $or: [{ endsAt: { $exists: false } }, { endsAt: { $gt: now } }],
      })
      .sort({ startsAt: -1 })
      .lean();
    if (!grant) return { planName: 'Free', entitlements: [] };
    const plan = await this.plans.findById(grant.planId).select('name').lean();
    return {
      planName: plan?.name ?? 'Current plan',
      entitlements: Object.entries(grant.values).map(([key, value]) => ({
        key,
        enabled: value === true || (typeof value === 'number' && value > 0),
        ...(typeof value === 'number' ? { limit: value, used: 0 } : {}),
      })),
    };
  }
}
