import { Injectable } from '@nestjs/common';
import { Environment, Paddle } from '@paddle/paddle-node-sdk';
import { ConfigManagerService } from '../config-manager/config-manager.service.js';
import {
  CheckoutRequest,
  CheckoutResult,
  PaymentAdapter,
  PaymentCapabilities,
  VerifiedPaymentEvent,
} from './payment-adapter.js';
@Injectable()
export class PaddleAdapter extends PaymentAdapter {
  readonly provider = 'paddle';
  readonly capabilities: PaymentCapabilities = {
    oneTime: true,
    subscriptions: true,
    refunds: true,
    hostedCheckout: true,
    bankTransfer: false,
  };
  constructor(private config: ConfigManagerService) {
    super();
  }
  async createCheckout(input: CheckoutRequest): Promise<CheckoutResult> {
    const paddle = await this.client();
    const priceId = input.metadata.priceId;
    if (!priceId) throw new Error('Paddle priceId is required');
    const tx = await paddle.transactions.create({
      items: [{ priceId, quantity: 1 }],
      customData: { paymentId: input.paymentId, reference: input.reference },
      collectionMode: 'automatic',
    });
    return {
      providerOrderId: tx.id,
      ...(tx.checkout?.url ? { checkoutUrl: tx.checkout.url } : {}),
    };
  }
  async verify(raw: string, signature: string): Promise<VerifiedPaymentEvent> {
    const secret = await this.config.getRequired('PADDLE_WEBHOOK_SECRET');
    const event = await (await this.client()).webhooks.unmarshal(raw, secret, signature);
    const data = event.data as unknown as Record<string, unknown>;
    const details = data.details as { totals?: { grandTotal?: string } } | undefined;
    const custom = (data.customData ?? {}) as Record<string, unknown>;
    const metadata = Object.fromEntries(Object.entries(custom).map(([k, v]) => [k, String(v)]));
    if (typeof data.status === 'string') metadata.providerStatus = data.status;
    if (typeof data.currentBillingPeriod === 'object' && data.currentBillingPeriod) {
      const period = data.currentBillingPeriod as { endsAt?: string };
      if (period.endsAt) metadata.currentPeriodEndsAt = period.endsAt;
    }
    return {
      provider: 'paddle',
      eventId: event.eventId,
      type: event.eventType,
      providerTransactionId: String(data.id ?? event.eventId),
      providerOrderId: String(data.id ?? ''),
      amountMinor: Number(details?.totals?.grandTotal ?? 0),
      currency: String(data.currencyCode ?? ''),
      paidAt: new Date(event.occurredAt),
      metadata,
      raw: JSON.parse(raw),
    };
  }
  private async client() {
    const key = await this.config.getRequired('PADDLE_API_KEY');
    const env = await this.config.get('PADDLE_ENVIRONMENT');
    return new Paddle(key, {
      environment: env === 'production' ? Environment.production : Environment.sandbox,
    });
  }
}
