import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import Stripe from 'stripe';
import { env } from '../../config/env.config';
import type { BillingPeriod, SubscriptionStatus } from '../../generated/prisma/enums';
import { PaymentProvider, type CheckoutRequest, type ProviderEvent, type ProviderSubscription } from './payment-provider';

const statusMap: Partial<Record<Stripe.Subscription.Status, SubscriptionStatus>> = {
  active: 'ACTIVE',
  trialing: 'ACTIVE',
  past_due: 'PAST_DUE',
  unpaid: 'PAST_DUE',
  canceled: 'CANCELED',
  incomplete_expired: 'EXPIRED',
};

function toDate(seconds: number | null | undefined) {
  return seconds ? new Date(seconds * 1000) : null;
}

function idOf(value: string | { id: string } | null | undefined) {
  if (!value) return null;
  return typeof value === 'string' ? value : value.id;
}

@Injectable()
export class StripePaymentProvider extends PaymentProvider {
  private client: Stripe | null = null;

  private get stripe() {
    if (!env.stripeSecretKey) throw new ServiceUnavailableException('Stripe no está configurado. Agregá STRIPE_SECRET_KEY al .env.');
    this.client ??= new Stripe(env.stripeSecretKey);
    return this.client;
  }

  async createCheckout(request: CheckoutRequest) {
    const prices = await this.stripe.prices.list({ lookup_keys: [request.priceKey], active: true, limit: 1 });
    const price = prices.data[0];
    if (!price) throw new BadRequestException(`No existe el precio ${request.priceKey} en Stripe`);

    const customerId = request.customerId ?? (await this.stripe.customers.create({ email: request.email, metadata: { ownerId: request.ownerId } })).id;
    const metadata = { ownerId: request.ownerId, planKey: request.planKey, billingPeriod: request.billingPeriod };
    const session = await this.stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      client_reference_id: request.ownerId,
      line_items: [{ price: price.id, quantity: 1 }],
      success_url: request.successUrl,
      cancel_url: request.cancelUrl,
      metadata,
      subscription_data: { metadata },
    });
    if (!session.url) throw new ServiceUnavailableException('Stripe no devolvió la URL de pago');
    return session.url;
  }

  parseWebhook(rawBody: Buffer, signature: string): ProviderEvent {
    if (!env.stripeWebhookSecret) throw new ServiceUnavailableException('Falta STRIPE_WEBHOOK_SECRET en el .env');
    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(rawBody, signature, env.stripeWebhookSecret);
    } catch {
      throw new BadRequestException('Firma de Stripe inválida');
    }

    switch (event.type) {
      case 'checkout.session.completed': {
        const subscriptionId = idOf(event.data.object.subscription);
        return subscriptionId ? { kind: 'subscription', id: event.id, type: event.type, subscriptionId } : { kind: 'ignored', id: event.id, type: event.type };
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
        return { kind: 'subscription', id: event.id, type: event.type, subscriptionId: event.data.object.id };
      case 'invoice.paid':
      case 'invoice.payment_failed': {
        const invoice = event.data.object;
        const subscriptionId = idOf(invoice.parent?.subscription_details?.subscription);
        if (!subscriptionId || !invoice.id) return { kind: 'ignored', id: event.id, type: event.type };
        const paid = event.type === 'invoice.paid';
        return {
          kind: 'payment',
          id: event.id,
          type: event.type,
          subscriptionId,
          invoiceId: invoice.id,
          amount: (paid ? invoice.amount_paid : invoice.amount_due) / 100,
          currency: invoice.currency,
          status: paid ? 'PAID' : 'FAILED',
          paidAt: paid ? toDate(invoice.status_transitions.paid_at) : null,
        };
      }
      default:
        return { kind: 'ignored', id: event.id, type: event.type };
    }
  }

  async getSubscription(subscriptionId: string): Promise<ProviderSubscription> {
    const subscription = await this.stripe.subscriptions.retrieve(subscriptionId);
    const billingPeriod = subscription.metadata.billingPeriod;
    return {
      id: subscription.id,
      customerId: idOf(subscription.customer) ?? '',
      status: statusMap[subscription.status] ?? null,
      ownerId: subscription.metadata.ownerId ?? null,
      planKey: subscription.metadata.planKey ?? null,
      billingPeriod: billingPeriod === 'MONTHLY' || billingPeriod === 'YEARLY' ? (billingPeriod as BillingPeriod) : null,
      startDate: toDate(subscription.start_date) ?? new Date(),
      endDate: toDate(subscription.items.data[0]?.current_period_end),
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
    };
  }
}
