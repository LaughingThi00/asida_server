import { describe, expect, it } from 'vitest';
import { Pay2sAdapter } from '../../src/modules/payments/pay2s.adapter.js';
describe('Pay2S adapter', () => {
  const adapter = new Pay2sAdapter({} as never);
  it('normalizes an inbound transaction without trusting the client', () => {
    const event = adapter.parseWebhook({
      id: 'bank-1',
      transferType: 'IN',
      transferAmount: 50000,
      content: 'Thanh toan PAYABCDEF123456',
    });
    expect(event).toMatchObject({
      eventId: 'bank-1',
      reference: 'PAYABCDEF123456',
      amountMinor: 50000,
      currency: 'VND',
    });
  });
  it('rejects payloads without a stable provider transaction id', () =>
    expect(() =>
      adapter.parseWebhook({
        transferType: 'IN',
        transferAmount: 1000,
        content: 'PAYABCDEF123456',
      }),
    ).toThrow());
  it('rejects outbound transactions', () =>
    expect(() =>
      adapter.parseWebhook({
        id: 'bank-2',
        transferType: 'OUT',
        transferAmount: 1000,
        content: 'PAYABCDEF123456',
      }),
    ).toThrow());
});
