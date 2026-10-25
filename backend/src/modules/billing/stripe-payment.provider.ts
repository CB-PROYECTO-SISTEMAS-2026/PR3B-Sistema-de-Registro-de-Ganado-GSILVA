import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import Stripe from 'stripe';
import { env } from '../../config/env.config';
import type { BillingPeriod, SubscriptionStatus } from '../../generated/prisma/enums';
import { PaymentProvider, type CheckoutRequest, type PortalRequest, type ProviderEvent, type ProviderSubscription } from './payment-provider';

const PORTAL_CONFIGURATION_APP = 'arreo-billing';

const statusMap: Partial<Record<Stripe.Subscription.Status, SubscriptionStatus>> = {
  active: 'ACTIVE',
  trialing: 'ACTIVE',
  past_due: 'PAST_DUE',
  unpaid: 'PAST_DUE',
  canceled: 'CANCELED',
  incomplete_expired: 'EXPIRED',
};

const periodMap: Partial<Record<Stripe.Price.Recurring.Interval, BillingPeriod>> = {
  month: 'MONTHLY',
  year: 'YEARLY',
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
  private portalConfigurationId: string | null = null;

  private get stripe() {
    if (!env.stripeSecretKey) throw new ServiceUnavailableException('Stripe no está configurado. Agregá STRIPE_SECRET_KEY al .env.');
    this.client ??= new Stripe(env.stripeSecretKey);
    return this.client;
  }

  private async findPrices(priceKeys: string[]) {
    const prices = await this.stripe.prices.list({ lookup_keys: priceKeys, active: true, limit: 100 });
    return prices.data;
  }

  private async findPrice(priceKey: string) {
    const [price] = await this.findPrices([priceKey]);
    if (!price) throw new BadRequestException(`No existe el precio ${priceKey} en Stripe`);
    return price;
  }

  async createCheckout(request: CheckoutRequest) {
    const price = await this.findPrice(request.priceKey);
    const customerId = request.customerId ?? (await this.stripe.customers.create({ email: request.email, metadata: { ownerId: request.ownerId } })).id;
    const metadata = { ownerId: request.ownerId };
    const session = await this.stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      client_reference_id: request.ownerId,
      line_items: [{ price: price.id, quantity: 1 }],
      success_url: request.successUrl,
      cancel_url: request.cancelUrl,
      locale: 'es',
      metadata,
      subscription_data: { metadata },
    });
    if (!session.url) throw new ServiceUnavailableException('Stripe no devolvió la URL de pago');
    return session.url;
  }

  async createPortal(request: PortalRequest) {
    const configuration = await this.ensurePortalConfiguration(request.availablePriceKeys);
    const params: Stripe.BillingPortal.SessionCreateParams = { customer: request.customerId, return_url: request.returnUrl, configuration, locale: 'es' };

    if (request.change) {
      const subscription = await this.stripe.subscriptions.retrieve(request.change.subscriptionId);
      const item = subscription.items.data[0];
      if (!item) throw new BadRequestException('La suscripción no tiene un plan asociado');
      const price = await this.findPrice(request.change.priceKey);
      params.flow_data = {
        type: 'subscription_update_confirm',
        subscription_update_confirm: { subscription: subscription.id, items: [{ id: item.id, price: price.id, quantity: 1 }] },
        after_completion: { type: 'redirect', redirect: { return_url: request.returnUrl } },
      };
    }

    const session = await this.stripe.billingPortal.sessions.create(params);
    return session.url;
  }

  private async ensurePortalConfiguration(priceKeys: string[]) {
    if (this.portalConfigurationId) return this.portalConfigurationId;

    const prices = await this.findPrices(priceKeys);
    const pricesByProduct = new Map<string, string[]>();
    for (const price of prices) {
      const productId = idOf(price.product);
      if (productId) pricesByProduct.set(productId, [...(pricesByProduct.get(productId) ?? []), price.id]);
    }

    const features: Stripe.BillingPortal.ConfigurationCreateParams.Features = {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: 'at_period_end' },
      subscription_update: {
        enabled: true,
        default_allowed_updates: ['price'],
        proration_behavior: 'always_invoice',
        products: [...pricesByProduct].map(([product, productPrices]) => ({ product, prices: productPrices, adjustable_quantity: { enabled: false } })),
      },
    };

    const existing = (await this.stripe.billingPortal.configurations.list({ active: true, limit: 100 })).data.find((configuration) => configuration.metadata?.app === PORTAL_CONFIGURATION_APP);
    const configuration = existing
      ? await this.stripe.billingPortal.configurations.update(existing.id, { features })
      : await this.stripe.billingPortal.configurations.create({ features, name: 'Arreo', metadata: { app: PORTAL_CONFIGURATION_APP } });

    this.portalConfigurationId = configuration.id;
    return configuration.id;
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
    const item = subscription.items.data[0];
    const interval = item?.price.recurring?.interval;
    return {
      id: subscription.id,
      customerId: idOf(subscription.customer) ?? '',
      status: statusMap[subscription.status] ?? null,
      ownerId: subscription.metadata.ownerId ?? null,
      priceKey: item?.price.lookup_key ?? null,
      billingPeriod: interval ? (periodMap[interval] ?? null) : null,
      startDate: toDate(subscription.start_date) ?? new Date(),
      endDate: toDate(item?.current_period_end),
      cancelAtPeriodEnd: subscription.cancel_at_period_end || subscription.cancel_at !== null,
    };
  }
}
