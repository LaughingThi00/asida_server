import { describe, expect, it, vi } from 'vitest';
import { PaymentsService } from '../../src/modules/payments/payments.service.js';
import { PaymentStatus } from '../../src/modules/payments/payment.schema.js';
function service(order: Record<string, unknown>, txCreate = vi.fn(async () => ({}))) {
  const orders = { findOne: vi.fn(async () => order) };
  const users = {
    findById: vi.fn(() => ({ lean: vi.fn(async () => ({ publicId: 'usr_test' })) })),
  };
  const entitlements = { provision: vi.fn(async () => undefined) };
  const gateway = { emit: vi.fn() };
  const plans = {
    resolvePrice: vi.fn(async () => ({
      plan: { _id: 'plan-object', entitlements: { feature: true } },
    })),
  };
  const txs = {
    create: txCreate,
    findOne: vi.fn(() => ({
      select: () => ({
        lean: async () => ({ paymentId: order.publicId, providerTransactionId: 'tx-1' }),
      }),
    })),
  };
  return {
    value: new PaymentsService(
      orders as never,
      txs as never,
      {} as never,
      users as never,
      {} as never,
      {} as never,
      gateway as never,
      plans as never,
      entitlements as never,
      {} as never,
      {} as never,
    ),
    entitlements,
    gateway,
  };
}
const event = {
  provider: 'pay2s' as const,
  eventId: 'evt-1',
  type: 'bank.transfer.in',
  providerTransactionId: 'tx-1',
  reference: 'PAYABCDEF123456',
  amountMinor: 50000,
  currency: 'VND',
  paidAt: new Date(),
  metadata: {},
  raw: { id: 'tx-1' },
};
describe('payment reconciliation', () => {
  it('recovers after the provider transaction was already inserted', async () => {
    const order = {
      publicId: 'pay_1',
      provider: 'pay2s',
      status: PaymentStatus.Pending,
      amountMinor: 50000,
      currency: 'VND',
      planId: 'plan_1',
      planPriceId: 'price_1',
      billingInterval: 'month',
      userId: 'user-object',
      save: vi.fn(async () => undefined),
    };
    const duplicate = vi.fn(async () => {
      throw { code: 11000 };
    });
    const built = service(order, duplicate);
    await expect(built.value.reconcile(event)).resolves.toMatchObject({ outcome: 'paid' });
    expect(order.status).toBe(PaymentStatus.Paid);
    expect(built.entitlements.provision).toHaveBeenCalledOnce();
    expect(built.gateway.emit).toHaveBeenCalledWith('usr_test', {
      paymentId: 'pay_1',
      status: 'succeeded',
    });
  });
  it('routes an amount mismatch to manual review without provisioning', async () => {
    const order = {
      publicId: 'pay_2',
      status: PaymentStatus.Pending,
      amountMinor: 60000,
      currency: 'VND',
      save: vi.fn(async () => undefined),
    };
    const built = service(order);
    await expect(built.value.reconcile(event)).resolves.toMatchObject({ outcome: 'manual_review' });
    expect(order.status).toBe(PaymentStatus.ManualReview);
    expect(built.entitlements.provision).not.toHaveBeenCalled();
  });
  it('routes a second provider transaction for one order to manual review', async () => {
    const order = {
      publicId: 'pay_3',
      status: PaymentStatus.Pending,
      amountMinor: 50000,
      currency: 'VND',
      save: vi.fn(async () => undefined),
    };
    const orders = { findOne: vi.fn(async () => order) };
    const txs = {
      create: vi.fn(async () => {
        throw { code: 11000 };
      }),
      findOne: vi.fn(() => ({
        select: () => ({ lean: async () => ({ providerTransactionId: 'different-tx' }) }),
      })),
    };
    const value = new PaymentsService(
      orders as never,
      txs as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      { provision: vi.fn() } as never,
      {} as never,
      {} as never,
    );
    await expect(value.reconcile(event)).resolves.toEqual({ outcome: 'manual_review' });
    expect(order.status).toBe(PaymentStatus.ManualReview);
  });
});
describe('checkout idempotency', () => {
  it('returns the existing user order for the same idempotency key', async () => {
    const existing = {
      publicId: 'pay_existing',
      provider: 'pay2s',
      status: PaymentStatus.Pending,
      amountMinor: 50000,
      currency: 'VND',
      applicationReference: 'PAYABCDEF123456',
    };
    const orders = { findOne: vi.fn(async () => existing), create: vi.fn() };
    const users = { findOne: vi.fn(() => ({ lean: async () => ({ _id: 'user-object' }) })) };
    const pay2s = { createCheckout: vi.fn() };
    const plans = {
      resolvePrice: vi.fn(async () => ({
        price: { publicId: 'price_1', provider: 'pay2s', amountMinor: 50000, currency: 'VND' },
        plan: { publicId: 'plan_1' },
      })),
    };
    const flags = { require: vi.fn(async () => undefined) };
    const value = new PaymentsService(
      orders as never,
      {} as never,
      {} as never,
      users as never,
      pay2s as never,
      {} as never,
      {} as never,
      plans as never,
      {} as never,
      flags as never,
      {} as never,
    );
    await expect(
      value.create('usr_1', {
        provider: 'pay2s' as never,
        planPriceId: 'price_1',
        idempotencyKey: 'idempotency-key-1',
      }),
    ).resolves.toMatchObject({ paymentId: 'pay_existing' });
    expect(orders.create).not.toHaveBeenCalled();
    expect(pay2s.createCheckout).not.toHaveBeenCalled();
  });
});
