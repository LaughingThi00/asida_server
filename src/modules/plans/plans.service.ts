import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { Plan, PlanDocument, PlanPrice, PlanPriceDocument } from './plan.schema.js';
@Injectable()
export class PlansService {
  constructor(
    @InjectModel(Plan.name) private plans: Model<PlanDocument>,
    @InjectModel(PlanPrice.name) private prices: Model<PlanPriceDocument>,
  ) {}
  async resolvePrice(id: string) {
    const price = await this.prices.findOne({ publicId: id, active: true }).lean();
    if (!price) throw new NotFoundException('Plan price not found');
    const plan = await this.plans.findOne({ _id: price.planId, active: true }).lean();
    if (!plan) throw new NotFoundException('Plan not found');
    return { price, plan };
  }
  async catalog() {
    const plans = await this.plans
      .find({ active: true })
      .select('publicId key name entitlements')
      .sort({ name: 1 })
      .lean();
    const prices = await this.prices
      .find({ active: true, planId: { $in: plans.map((p) => p._id) } })
      .select('publicId planId provider amountMinor currency interval')
      .lean();
    return prices.flatMap((price) => {
      const plan = plans.find((item) => String(item._id) === String(price.planId));
      if (!plan) return [];
      const divisor = price.currency === 'VND' ? 1 : 100;
      return [
        {
          id: price.publicId,
          name: plan.name,
          kind: price.interval === 'one_time' ? 'one_time' : 'subscription',
          currency: price.currency,
          displayPrice: new Intl.NumberFormat('en', {
            style: 'currency',
            currency: price.currency,
          }).format(price.amountMinor / divisor),
          ...(price.interval !== 'one_time' ? { billingInterval: price.interval } : {}),
          features: Object.entries(plan.entitlements)
            .filter(([, value]) => value === true || (typeof value === 'number' && value > 0))
            .map(([key]) => key),
          available: true,
          provider: price.provider,
        },
      ];
    });
  }
}
