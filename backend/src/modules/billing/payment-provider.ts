import type { BillingPeriod, PaymentStatus, SubscriptionStatus } from '../../generated/prisma/enums';

export interface CheckoutRequest {
  ownerId: string;
  email: string;
  customerId: string | null;
  priceKey: string;
  billingPeriod: BillingPeriod;
  successUrl: string;
  cancelUrl: string;
}

export interface PortalRequest {
  customerId: string;
  returnUrl: string;
  availablePriceKeys: string[];
  change?: { subscriptionId: string; priceKey: string };
}

export interface ProviderSubscription {
  id: string;
  customerId: string;
  status: SubscriptionStatus | null;
  ownerId: string | null;
  priceKey: string | null;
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
  abstract createPortal(request: PortalRequest): Promise<string>;
  abstract parseWebhook(rawBody: Buffer, signature: string): ProviderEvent;
  abstract getSubscription(subscriptionId: string): Promise<ProviderSubscription>;
}
