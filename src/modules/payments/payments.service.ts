import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { FastifyReply } from 'fastify';
import { createHash, randomBytes } from 'node:crypto';
import {
  PaymentOrder,
  PaymentProvider,
  PaymentStatus,
  PaymentTransaction,
  Subscription,
} from './payment.schema.js';
import type { PaymentOrderDocument } from './payment.schema.js';
import { Pay2sAdapter } from './pay2s.adapter.js';
import { PaddleAdapter } from './paddle.adapter.js';
import type { VerifiedPaymentEvent } from './payment-adapter.js';
import { PaymentsGateway } from './payments.gateway.js';
import { User } from '../users/user.schema.js';
import { PlansService } from '../plans/plans.service.js';
import { EntitlementsService } from '../entitlements/entitlements.service.js';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service.js';
import { ConfigManagerService } from '../config-manager/config-manager.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
@Injectable()
export class PaymentsService {
  private readonly paidHandlers = new Map<
    string,
    (order: PaymentOrder | PaymentOrderDocument) => Promise<void>
  >();
  constructor(
    @InjectModel(PaymentOrder.name) private orders: Model<PaymentOrder>,
    @InjectModel(PaymentTransaction.name) private txs: Model<PaymentTransaction>,
    @InjectModel(Subscription.name) private subscriptions: Model<Subscription>,
    @InjectModel(User.name) private users: Model<User>,
    private pay2s: Pay2sAdapter,
    private paddle: PaddleAdapter,
    private gateway: PaymentsGateway,
    private plans: PlansService,
    private entitlements: EntitlementsService,
    private flags: FeatureFlagsService,
    private config: ConfigManagerService,
    @Optional() private notifications?: NotificationsService,
  ) {}
  async create(
    userPublicId: string,
    input: { provider: PaymentProvider; planPriceId: string; idempotencyKey?: string },
  ) {
    await this.flags.require('payments');
    await this.flags.require(input.provider);
    const { price, plan } = await this.plans.resolvePrice(input.planPriceId);
    if (price.provider !== input.provider)
      throw new BadRequestException('Provider does not match plan price');
    if (price.provider === PaymentProvider.Pay2s && price.currency !== 'VND')
      throw new BadRequestException('Pay2S prices must use VND');
    const user = await this.users.findOne({ publicId: userPublicId }).lean();
    if (!user) throw new NotFoundException();
    const existing = input.idempotencyKey
      ? await this.orders.findOne({ userId: user._id, requestIdempotencyKey: input.idempotencyKey })
      : await this.orders.findOne({
          userId: user._id,
          planPriceId: input.planPriceId,
          provider: input.provider,
          status: PaymentStatus.Pending,
          createdAt: { $gte: new Date(Date.now() - 120_000) },
        });
    if (existing) return this.view(existing);
    const requestIdempotencyKey = input.idempotencyKey ?? randomBytes(24).toString('base64url');
    const reference = `PAY${randomBytes(10).toString('hex').toUpperCase()}`;
    let order: PaymentOrderDocument;
    try {
      order = await this.orders.create({
        userId: user._id,
        provider: price.provider,
        amountMinor: price.amountMinor,
        currency: price.currency,
        purpose: 'plan_purchase',
        planPriceId: price.publicId,
        planId: plan.publicId,
        billingInterval: price.interval,
        applicationReference: reference,
        requestIdempotencyKey,
      });
    } catch (e: unknown) {
      if ((e as { code?: number }).code === 11000) {
        const raced = await this.orders.findOne({ userId: user._id, requestIdempotencyKey });
        if (raced) return this.view(raced);
      }
      throw e;
    }
    const adapter = price.provider === PaymentProvider.Pay2s ? this.pay2s : this.paddle;
    try {
      const checkout = await adapter.createCheckout({
        paymentId: order.publicId,
        reference,
        amountMinor: price.amountMinor,
        currency: price.currency,
        purpose: 'plan_purchase',
        metadata: price.providerPriceId ? { priceId: price.providerPriceId } : {},
      });
      Object.assign(order, checkout);
      await order.save();
      return this.view(order);
    } catch (error) {
      order.status = PaymentStatus.Failed;
      await order.save();
      throw error;
    }
  }
  async get(userPublicId: string, paymentId: string) {
    const user = await this.users.findOne({ publicId: userPublicId }).lean();
    if (!user) throw new NotFoundException();
    const order = await this.orders.findOne({ publicId: paymentId, userId: user._id });
    if (!order) throw new NotFoundException();
    if (
      order.status === PaymentStatus.Pending &&
      order.expiresAt &&
      order.expiresAt <= new Date()
    ) {
      order.status = PaymentStatus.Expired;
      await order.save();
    }
    return this.statusView(order);
  }
  async reconcile(event: VerifiedPaymentEvent) {
    const provider = event.provider === 'paddle' ? PaymentProvider.Paddle : PaymentProvider.Pay2s;
    const order = event.reference
      ? await this.orders.findOne({ provider, applicationReference: event.reference })
      : event.providerOrderId
        ? await this.orders.findOne({ provider, providerOrderId: event.providerOrderId })
        : null;
    if (!order) return { outcome: 'unmatched' };
    if (order.status === PaymentStatus.Paid) {
      await this.runPaidHandler(order);
      await this.notifyPaid(order);
      return { outcome: 'duplicate' };
    }
    if (
      order.amountMinor !== event.amountMinor ||
      order.currency !== event.currency.toUpperCase()
    ) {
      order.status = PaymentStatus.ManualReview;
      await order.save();
      return { outcome: 'manual_review' };
    }
    try {
      await this.txs.create({
        provider: event.provider,
        providerTransactionId: event.providerTransactionId,
        paymentId: order.publicId,
        amountMinor: event.amountMinor,
        currency: event.currency,
        payloadHash: createHash('sha256').update(JSON.stringify(event.raw)).digest('hex'),
      });
    } catch (e: unknown) {
      if ((e as { code?: number }).code !== 11000) throw e;
      const prior = await this.txs
        .findOne({
          $or: [
            { paymentId: order.publicId },
            { provider: event.provider, providerTransactionId: event.providerTransactionId },
          ],
        })
        .select('paymentId providerTransactionId')
        .lean();
      if (
        !prior ||
        prior.paymentId !== order.publicId ||
        prior.providerTransactionId !== event.providerTransactionId
      ) {
        order.status = PaymentStatus.ManualReview;
        await order.save();
        return { outcome: 'manual_review' };
      }
    }
    const plan =
      order.planId && order.userId ? await this.plans.resolvePrice(order.planPriceId!) : undefined;
    if (plan && order.userId)
      await this.entitlements.provision({
        userId: order.userId,
        planId: plan.plan._id,
        paymentId: order.publicId,
        interval: order.billingInterval!,
        values: plan.plan.entitlements,
        paidAt: event.paidAt,
      });
    order.status = PaymentStatus.Paid;
    order.paidAt = event.paidAt;
    await order.save();
    await this.runPaidHandler(order);
    await this.notifyPaid(order);
    return { outcome: 'paid', paymentId: order.publicId };
  }
  async reconcileSubscription(event: VerifiedPaymentEvent) {
    const paymentId = event.metadata.paymentId;
    if (!paymentId || !event.providerOrderId) return { outcome: 'unmatched' };
    const order = await this.orders.findOne({ publicId: paymentId, status: PaymentStatus.Paid });
    if (!order || !order.planId) return { outcome: 'unmatched' };
    const status = event.metadata.providerStatus ?? 'unknown';
    await this.subscriptions.updateOne(
      { provider: event.provider, providerSubscriptionId: event.providerOrderId },
      {
        $set: {
          userId: order.userId,
          planId: order.planId,
          status,
          ...(event.metadata.currentPeriodEndsAt
            ? { currentPeriodEndsAt: new Date(event.metadata.currentPeriodEndsAt) }
            : {}),
          ...(status === 'canceled' ? { cancelledAt: event.paidAt } : {}),
        },
      },
      { upsert: true },
    );
    return { outcome: 'processed' };
  }
  async qr(userPublicId: string, paymentId: string, reply: FastifyReply) {
    const user = await this.users.findOne({ publicId: userPublicId }).lean();
    if (!user) throw new NotFoundException();
    const order = await this.orders
      .findOne({
        publicId: paymentId,
        userId: user._id,
        provider: PaymentProvider.Pay2s,
        status: { $in: [PaymentStatus.Pending, PaymentStatus.Paid] },
      })
      .lean();
    if (!order) throw new NotFoundException();
    return this.sendQr(order, reply);
  }
  /**
   * Features that own a guest payment (no user account) register a handler per `purpose`.
   * It runs only after the order is durably marked paid and must be idempotent.
   */
  registerPaidHandler(
    purpose: string,
    handler: (order: PaymentOrder | PaymentOrderDocument) => Promise<void>,
  ): void {
    this.paidHandlers.set(purpose, handler);
  }
  async createGuestCheckout(input: { purpose: string; subjectId: string; amountMinor: number }) {
    await this.flags.require('payments');
    await this.flags.require('pay2s');
    if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor < 1)
      throw new BadRequestException('Invalid amount');
    const existing = await this.orders.findOne({
      purpose: input.purpose,
      subjectId: input.subjectId,
      provider: PaymentProvider.Pay2s,
      status: PaymentStatus.Pending,
      amountMinor: input.amountMinor,
      expiresAt: { $gt: new Date() },
    });
    if (existing) return this.view(existing);
    const reference = `PAY${randomBytes(10).toString('hex').toUpperCase()}`;
    const order = await this.orders.create({
      provider: PaymentProvider.Pay2s,
      amountMinor: input.amountMinor,
      currency: 'VND',
      purpose: input.purpose,
      subjectId: input.subjectId,
      applicationReference: reference,
      requestIdempotencyKey: randomBytes(24).toString('base64url'),
    });
    try {
      const checkout = await this.pay2s.createCheckout({
        paymentId: order.publicId,
        reference,
        amountMinor: input.amountMinor,
        currency: 'VND',
        purpose: input.purpose,
        metadata: {},
      });
      Object.assign(order, checkout);
      await order.save();
      return this.view(order);
    } catch (error) {
      order.status = PaymentStatus.Failed;
      await order.save();
      throw error;
    }
  }
  async getGuestOrder(paymentId: string, subjectId: string) {
    const order = await this.orders.findOne({ publicId: paymentId, subjectId });
    if (!order) throw new NotFoundException();
    if (order.status === PaymentStatus.Pending && order.expiresAt && order.expiresAt <= new Date()) {
      order.status = PaymentStatus.Expired;
      await order.save();
    }
    return order;
  }
  guestView(order: PaymentOrder | PaymentOrderDocument) {
    return this.view(order);
  }
  async guestQr(paymentId: string, subjectId: string, reply: FastifyReply) {
    const order = await this.orders
      .findOne({
        publicId: paymentId,
        subjectId,
        provider: PaymentProvider.Pay2s,
        status: { $in: [PaymentStatus.Pending, PaymentStatus.Paid] },
      })
      .lean();
    if (!order) throw new NotFoundException();
    return this.sendQr(order, reply);
  }
  private async runPaidHandler(order: PaymentOrder | PaymentOrderDocument) {
    const handler = this.paidHandlers.get(order.purpose);
    if (handler) await handler(order);
  }
  private async sendQr(
    order: { amountMinor: number; applicationReference?: string | undefined },
    reply: FastifyReply,
  ) {
    const bin = await this.config.getRequired('PAY2S_BANK_BIN');
    const account = await this.config.getRequired('PAY2S_ACCOUNT_NUMBER');
    const url = `https://img.vietqr.io/image/${encodeURIComponent(bin)}-${encodeURIComponent(account)}-compact2.png?${new URLSearchParams({ amount: String(order.amountMinor), addInfo: order.applicationReference! })}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    const length = Number(response.headers.get('content-length') ?? 0);
    if (!response.ok || (length && length > 2_000_000))
      throw new BadGatewayException('QR provider unavailable');
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > 2_000_000) throw new BadGatewayException('QR response too large');
    reply.headers({
      'Content-Type': response.headers.get('content-type')?.startsWith('image/')
        ? response.headers.get('content-type')!
        : 'image/png',
      'Cache-Control': 'private, max-age=60',
      'X-Content-Type-Options': 'nosniff',
    });
    return reply.send(bytes);
  }
  private view(order: PaymentOrder | PaymentOrderDocument) {
    const status = order.status === PaymentStatus.Paid ? 'succeeded' : order.status;
    return order.provider === PaymentProvider.Paddle
      ? {
          provider: 'paddle',
          paymentId: order.publicId,
          transactionId: order.providerOrderId,
          status,
        }
      : {
          provider: 'pay2s',
          paymentId: order.publicId,
          qrPayload: order.applicationReference,
          qrImageUrl: order.qrImageUrl,
          transferCode: order.applicationReference,
          amount: order.amountMinor,
          currency: order.currency,
          expiresAt: order.expiresAt,
          status,
        };
  }
  private statusView(order: PaymentOrderDocument) {
    const status =
      order.status === PaymentStatus.Paid
        ? 'succeeded'
        : order.status === PaymentStatus.ManualReview || order.status === PaymentStatus.Cancelled
          ? 'failed'
          : order.status;
    return {
      id: order.publicId,
      provider: order.provider,
      status,
      updatedAt: order.get('updatedAt') as Date,
    };
  }
  private async notifyPaid(order: PaymentOrder | PaymentOrderDocument) {
    if (!order.userId) return;
    const user = await this.users.findById(order.userId).lean();
    if (!user) return;
    if (this.notifications) {
      await this.notifications.create(
        order.userId,
        user.publicId,
        'payment.succeeded',
        {
          title: 'Payment confirmed',
          body: 'Your payment was confirmed and your account access was updated.',
          href: '/account/billing?payment=success',
          paymentId: order.publicId,
        },
        `payment:${order.publicId}:succeeded`,
      );
    }
    await this.gateway.emit(user.publicId, { paymentId: order.publicId, status: 'succeeded' });
  }
}
