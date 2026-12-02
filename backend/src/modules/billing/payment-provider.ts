import type { BillingPeriod, PaymentStatus, SubscriptionStatus } from '../../generated/prisma/enums';

export interface PriceSpec {
  priceKey: string;
  planKey: string;
  planName: string;
  unitAmountCents: number;
  interval: 'month' | 'year';
}

export interface CheckoutRequest {
  ownerId: string;
  email: string;
  customerId: string | null;
  priceKey: string;
  priceSpec?: PriceSpec;
  billingPeriod: BillingPeriod;
  successUrl: string;
  cancelUrl: string;
}

export interface PortalRequest {
  customerId: string;
  returnUrl: string;
  availablePriceKeys: string[];
  availablePriceSpecs?: PriceSpec[];
  change?: { subscriptionId: string; priceKey: string; priceSpec?: PriceSpec };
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
  abstract cancelSubscription(subscriptionId: string): Promise<ProviderSubscription>;

  async findLatestCustomerSubscription(_params: {
    customerId: string | null;
    email: string;
    ownerId: string;
  }): Promise<ProviderSubscription | null> {
    return null;
  }
}
