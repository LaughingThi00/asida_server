export interface CheckoutRequest {
  paymentId: string;
  reference: string;
  amountMinor: number;
  currency: string;
  purpose: string;
  metadata: Record<string, string>;
}
export interface CheckoutResult {
  providerOrderId?: string;
  checkoutUrl?: string;
  qrImageUrl?: string;
  expiresAt?: Date;
}
export interface VerifiedPaymentEvent {
  provider: 'paddle' | 'pay2s';
  eventId: string;
  type: string;
  providerTransactionId: string;
  reference?: string;
  providerOrderId?: string;
  amountMinor: number;
  currency: string;
  paidAt: Date;
  metadata: Record<string, string>;
  raw: unknown;
}
export interface PaymentCapabilities {
  oneTime: boolean;
  subscriptions: boolean;
  refunds: boolean;
  hostedCheckout: boolean;
  bankTransfer: boolean;
}
export abstract class PaymentAdapter {
  abstract readonly provider: string;
  abstract readonly capabilities: PaymentCapabilities;
  abstract createCheckout(input: CheckoutRequest): Promise<CheckoutResult>;
}
