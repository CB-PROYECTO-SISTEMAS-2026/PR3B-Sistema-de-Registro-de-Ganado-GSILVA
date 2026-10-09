import type { BillingPeriod, PaymentStatus, SubscriptionStatus } from '../../generated/prisma/enums';

export interface CheckoutRequest {
  ownerId: string;
  email: string;
  customerId: string | null;
  priceKey: string;
  planKey: string;
  billingPeriod: BillingPeriod;
  successUrl: string;
  cancelUrl: string;
}

export interface ProviderSubscription {
  id: string;
  customerId: string;
  status: SubscriptionStatus | null;
  ownerId: string | null;
  planKey: string | null;
  billingPeriod: BillingPeriod | null;
  startDate: Date;
  endDate: Date | null;
  cancelAtPeriodEnd: boolean;
}

export type ProviderEvent =
  | { kind: 'subscription'; id: string; type: string; subscriptionId: string }
  | { kind: 'payment'; id: string; type: string; subscriptionId: string; invoiceId: string; amount: number; currency: string; status: PaymentStatus; paidAt: Date | null }
  | { kind: 'ignored'; id: string; type: string };

export abstract class PaymentProvider {
  abstract createCheckout(request: CheckoutRequest): Promise<string>;
  abstract parseWebhook(rawBody: Buffer, signature: string): ProviderEvent;
  abstract getSubscription(subscriptionId: string): Promise<ProviderSubscription>;
}
