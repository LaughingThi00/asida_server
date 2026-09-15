import { Injectable } from '@nestjs/common';
import { ConfigManagerService } from '../config-manager/config-manager.service.js';
import {
  CheckoutRequest,
  CheckoutResult,
  PaymentAdapter,
  PaymentCapabilities,
  VerifiedPaymentEvent,
} from './payment-adapter.js';
@Injectable()
export class Pay2sAdapter extends PaymentAdapter {
  readonly provider = 'pay2s';
  readonly capabilities: PaymentCapabilities = {
    oneTime: true,
    subscriptions: false,
    refunds: false,
    hostedCheckout: false,
    bankTransfer: true,
  };
  constructor(private config: ConfigManagerService) {
    super();
  }
  async createCheckout(input: CheckoutRequest): Promise<CheckoutResult> {
    await this.config.getRequired('PAY2S_BANK_BIN');
    await this.config.getRequired('PAY2S_ACCOUNT_NUMBER');
    return {
      qrImageUrl: `${process.env.API_URL}/api/v1/payments/${input.paymentId}/qr`,
      expiresAt: new Date(Date.now() + 15 * 60_000),
    };
  }
  parseWebhook(body: unknown): VerifiedPaymentEvent {
    const root = body as Record<string, unknown>;
    const rows = Array.isArray(root.transactions) ? root.transactions : [root];
    const row = rows.find((x) => (x as Record<string, unknown>).transferType === 'IN') as
      | Record<string, unknown>
      | undefined;
    if (!row) throw new Error('Missing inbound transaction');
    const content = String(row.content ?? row.description ?? '').toUpperCase();
    const reference = content.match(/PAY[A-Z0-9]{12,40}/)?.[0];
    const amount = Number(row.transferAmount ?? row.amount);
    const id = String(row.id ?? row.transactionId ?? row.referenceNumber ?? '');
    const paidAt = row.transactionDate ? new Date(String(row.transactionDate)) : new Date();
    if (
      !id ||
      !reference ||
      !Number.isSafeInteger(amount) ||
      amount < 1 ||
      Number.isNaN(paidAt.getTime())
    )
      throw new Error('Invalid Pay2S transaction');
    return {
      provider: 'pay2s',
      eventId: id,
      type: 'bank.transfer.in',
      providerTransactionId: id,
      reference,
      amountMinor: amount,
      currency: 'VND',
      paidAt,
      metadata: {},
      raw: body,
    };
  }
}
