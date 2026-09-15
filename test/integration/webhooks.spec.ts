import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { WebhooksController } from '../../src/modules/webhooks/webhooks.controller.js';

const event = {
  provider: 'pay2s',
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
function controller(
  input: {
    token?: string;
    parse?: () => unknown;
    verify?: () => Promise<unknown>;
    events?: unknown;
    payments?: unknown;
  } = {},
) {
  return new WebhooksController(
    { getRequired: vi.fn(async () => input.token ?? 'secret') } as never,
    { verify: input.verify ?? vi.fn() } as never,
    { parseWebhook: input.parse ?? vi.fn(() => event) } as never,
    (input.payments ?? {
      reconcile: vi.fn(async () => ({ outcome: 'paid' })),
      reconcileSubscription: vi.fn(),
    }) as never,
    (input.events ?? {
      create: vi.fn(async () => ({})),
      updateOne: vi.fn(async () => ({})),
    }) as never,
  );
}
describe('webhook boundary', () => {
  it('rejects an invalid Pay2S bearer before reconciliation', async () => {
    await expect(controller().handlePay2s('Bearer wrong', {})).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
  it('maps an invalid Pay2S payload to 400', async () => {
    await expect(
      controller({
        parse: () => {
          throw new Error('Invalid Pay2S transaction');
        },
      }).handlePay2s('Bearer secret', {}),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
  it('rejects invalid Paddle signatures', async () => {
    const request = { rawBody: Buffer.from('{}') } as never;
    await expect(
      controller({
        verify: async () => {
          throw new Error('bad signature');
        },
      }).handlePaddle('bad', request),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
  it('reconciles a valid inbound Pay2S event', async () => {
    const payments = {
      reconcile: vi.fn(async () => ({ outcome: 'paid' })),
      reconcileSubscription: vi.fn(),
    };
    await expect(controller({ payments }).handlePay2s('Bearer secret', {})).resolves.toEqual({
      received: true,
    });
    expect(payments.reconcile).toHaveBeenCalledWith(event);
  });
  it('acknowledges an already processed event without repeating effects', async () => {
    const events = {
      create: vi.fn(async () => {
        throw { code: 11000 };
      }),
      findOne: vi.fn(() => ({ lean: async () => ({ status: 'processed' }) })),
      updateOne: vi.fn(),
    };
    const payments = { reconcile: vi.fn(), reconcileSubscription: vi.fn() };
    await expect(
      controller({ events, payments }).handlePay2s('Bearer secret', {}),
    ).resolves.toEqual({ received: true, duplicate: true });
    expect(payments.reconcile).not.toHaveBeenCalled();
  });
});
