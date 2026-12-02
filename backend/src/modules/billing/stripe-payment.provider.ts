import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import Stripe from 'stripe';
import { env } from '../../config/env.config';
import type { BillingPeriod, SubscriptionStatus } from '../../generated/prisma/enums';
import {
  PaymentProvider,
  type CheckoutRequest,
  type PortalRequest,
  type PriceSpec,
  type ProviderEvent,
  type ProviderSubscription,
} from './payment-provider';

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
  private readonly logger = new Logger(StripePaymentProvider.name);
  private client: Stripe | null = null;
  private portalConfigurationId: string | null = null;

  private get stripe() {
    if (!env.stripeSecretKey) throw new ServiceUnavailableException('Stripe no está configurado. Agregá STRIPE_SECRET_KEY al .env.');
    this.client ??= new Stripe(env.stripeSecretKey);
    return this.client;
  }

  private async findPrices(priceKeys: string[]) {
    if (priceKeys.length === 0) return [];
    const prices = await this.stripe.prices.list({ lookup_keys: priceKeys, active: true, limit: 100 });
    return prices.data;
  }

  private async ensurePrice(priceKey: string, spec?: PriceSpec): Promise<Stripe.Price> {
    const [existing] = await this.findPrices([priceKey]);
    if (existing) return existing;
    if (!spec) {
      throw new BadRequestException(`No existe el precio ${priceKey} en Stripe`);
    }

    this.logger.log(`Auto-creando producto y precio en Stripe para ${priceKey}`);
    const products = await this.stripe.products.list({ active: true, limit: 100 });
    let product = products.data.find(
      (item) =>
        item.metadata?.planKey === spec.planKey ||
        item.name === `Arreo ${spec.planName}` ||
        item.name === spec.planName,
    );

    if (!product) {
      product = await this.stripe.products.create({
        name: `Arreo ${spec.planName}`,
        metadata: {
          app: PORTAL_CONFIGURATION_APP,
          planKey: spec.planKey,
        },
      });
    }

    return this.stripe.prices.create({
      product: product.id,
      currency: 'usd',
      unit_amount: spec.unitAmountCents,
      recurring: { interval: spec.interval },
      lookup_key: spec.priceKey,
      transfer_lookup_key: true,
      metadata: {
        app: PORTAL_CONFIGURATION_APP,
        planKey: spec.planKey,
        priceKey: spec.priceKey,
      },
    });
  }

  private async ensurePrices(priceKeys: string[], specs?: PriceSpec[]): Promise<Stripe.Price[]> {
    const existing = await this.findPrices(priceKeys);
    if (!specs || specs.length === 0) return existing;

    const byKey = new Map<string, Stripe.Price>();
    for (const price of existing) {
      if (price.lookup_key) byKey.set(price.lookup_key, price);
    }

    for (const spec of specs) {
      if (!byKey.has(spec.priceKey)) {
        const created = await this.ensurePrice(spec.priceKey, spec);
        byKey.set(spec.priceKey, created);
      }
    }

    return [...byKey.values()];
  }

  private async resolveCustomerId(customerId: string | null, email: string, ownerId: string): Promise<string> {
    if (customerId) {
      try {
        const existing = await this.stripe.customers.retrieve(customerId);
        if (!('deleted' in existing && existing.deleted)) {
          return existing.id;
        }
      } catch {
        // Customer does not exist in this Stripe account/environment; fall back to search/create
      }
    }

    const byEmail = await this.stripe.customers.list({ email, limit: 10 });
    const matched =
      byEmail.data.find((customer) => customer.metadata?.ownerId === ownerId) ??
      byEmail.data[0];
    if (matched) {
      if (matched.metadata?.ownerId !== ownerId) {
        await this.stripe.customers.update(matched.id, {
          metadata: { ...matched.metadata, ownerId },
        });
      }
      return matched.id;
    }

    const created = await this.stripe.customers.create({
      email,
      metadata: { ownerId },
    });
    return created.id;
  }

  async createCheckout(request: CheckoutRequest) {
    const price = await this.ensurePrice(request.priceKey, request.priceSpec);
    const customerId = await this.resolveCustomerId(request.customerId, request.email, request.ownerId);
    const metadata = { ownerId: request.ownerId, priceKey: request.priceKey };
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
    let configuration: string | undefined;
    try {
      configuration = await this.ensurePortalConfiguration(request.availablePriceKeys, request.availablePriceSpecs);
    } catch (error) {
      this.logger.warn(`No se pudo crear la configuración personalizada del portal de Stripe, usando la predeterminada: ${error instanceof Error ? error.message : String(error)}`);
    }

    const params: Stripe.BillingPortal.SessionCreateParams = {
      customer: request.customerId,
      return_url: request.returnUrl,
      ...(configuration ? { configuration } : {}),
      locale: 'es',
    };

    if (request.change) {
      const subscription = await this.stripe.subscriptions.retrieve(request.change.subscriptionId);
      const item = subscription.items.data[0];
      if (!item) throw new BadRequestException('La suscripción no tiene un plan asociado');
      const price = await this.ensurePrice(request.change.priceKey, request.change.priceSpec);

      if (subscription.cancel_at_period_end) {
        await this.stripe.subscriptions.update(subscription.id, {
          cancel_at_period_end: false,
        });
      }

      params.flow_data = {
        type: 'subscription_update_confirm',
        subscription_update_confirm: {
          subscription: subscription.id,
          items: [{ id: item.id, price: price.id, quantity: 1 }],
        },
        after_completion: {
          type: 'redirect',
          redirect: { return_url: request.returnUrl },
        },
      };

      try {
        const session = await this.stripe.billingPortal.sessions.create(params);
        return session.url;
      } catch (error) {
        this.logger.warn(
          `El portal de Stripe rechazó flow_data para cambio de plan (${error instanceof Error ? error.message : String(error)}). Aplicando actualización directa de suscripción en Stripe.`,
        );
        await this.stripe.subscriptions.update(subscription.id, {
          items: [{ id: item.id, price: price.id, quantity: 1 }],
          proration_behavior: 'always_invoice',
          cancel_at_period_end: false,
          metadata: {
            ...subscription.metadata,
            priceKey: request.change.priceKey,
          },
        });
        return request.returnUrl;
      }
    }

    try {
      const session = await this.stripe.billingPortal.sessions.create(params);
      return session.url;
    } catch (error) {
      if (configuration) {
        const fallbackSession = await this.stripe.billingPortal.sessions.create({
          customer: request.customerId,
          return_url: request.returnUrl,
          locale: 'es',
        });
        return fallbackSession.url;
      }
      throw error;
    }
  }

  private async ensurePortalConfiguration(priceKeys: string[], specs?: PriceSpec[]) {
    if (this.portalConfigurationId) return this.portalConfigurationId;

    const prices = await this.ensurePrices(priceKeys, specs);
    const pricesByProduct = new Map<string, string[]>();
    for (const price of prices) {
      const productId = idOf(price.product);
      if (productId) pricesByProduct.set(productId, [...(pricesByProduct.get(productId) ?? []), price.id]);
    }

    const products = [...pricesByProduct].map(([product, productPrices]) => ({
      product,
      prices: productPrices,
      adjustable_quantity: { enabled: false },
    }));

    const features: Stripe.BillingPortal.ConfigurationCreateParams.Features = {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: 'at_period_end' },
      ...(products.length > 0
        ? {
            subscription_update: {
              enabled: true,
              default_allowed_updates: ['price'],
              proration_behavior: 'always_invoice',
              products,
            },
          }
        : {}),
    };

    const existing = (await this.stripe.billingPortal.configurations.list({ active: true, limit: 100 })).data.find(
      (configuration) => configuration.metadata?.app === PORTAL_CONFIGURATION_APP,
    );
    const configuration = existing
      ? await this.stripe.billingPortal.configurations.update(existing.id, { features })
      : await this.stripe.billingPortal.configurations.create({
          features,
          business_profile: { headline: 'Arreo' },
          metadata: { app: PORTAL_CONFIGURATION_APP },
        });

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

  private mapSubscription(subscription: Stripe.Subscription, fallbackOwnerId: string | null = null): ProviderSubscription {
    const item = subscription.items.data[0];
    const interval = item?.price.recurring?.interval;
    const priceKey =
      item?.price.lookup_key ??
      item?.price.metadata?.priceKey ??
      subscription.metadata?.priceKey ??
      null;
    return {
      id: subscription.id,
      customerId: idOf(subscription.customer) ?? '',
      status: statusMap[subscription.status] ?? null,
      ownerId: subscription.metadata?.ownerId ?? fallbackOwnerId,
      priceKey,
      billingPeriod: interval ? (periodMap[interval] ?? null) : null,
      startDate: toDate(subscription.start_date) ?? new Date(),
      endDate: toDate(item?.current_period_end),
      cancelAtPeriodEnd: subscription.cancel_at_period_end || subscription.cancel_at !== null,
    };
  }

  async getSubscription(subscriptionId: string): Promise<ProviderSubscription> {
    const subscription = await this.stripe.subscriptions.retrieve(subscriptionId);
    return this.mapSubscription(subscription);
  }

  async cancelSubscription(subscriptionId: string): Promise<ProviderSubscription> {
    const updated = await this.stripe.subscriptions.update(subscriptionId, {
      cancel_at_period_end: true,
    });
    return this.mapSubscription(updated);
  }

  override async findLatestCustomerSubscription(params: {
    customerId: string | null;
    email: string;
    ownerId: string;
  }): Promise<ProviderSubscription | null> {
    if (!env.stripeSecretKey) return null;

    const candidateCustomerIds = new Set<string>();
    if (params.customerId) {
      candidateCustomerIds.add(params.customerId);
    }

    const byEmail = await this.stripe.customers.list({ email: params.email, limit: 10 });
    for (const customer of byEmail.data) {
      candidateCustomerIds.add(customer.id);
    }

    if (candidateCustomerIds.size === 0) return null;

    const allSubscriptions: Stripe.Subscription[] = [];
    for (const custId of candidateCustomerIds) {
      try {
        const list = await this.stripe.subscriptions.list({
          customer: custId,
          status: 'all',
          limit: 10,
        });
        allSubscriptions.push(...list.data);
      } catch {
        // Ignore invalid customer IDs from a previous Stripe key
      }
    }

    if (allSubscriptions.length === 0) return null;

    const priority: Record<string, number> = {
      active: 5,
      trialing: 4,
      past_due: 3,
      unpaid: 2,
      canceled: 1,
    };

    allSubscriptions.sort((a, b) => {
      const scoreDiff = (priority[b.status] ?? 0) - (priority[a.status] ?? 0);
      if (scoreDiff !== 0) return scoreDiff;
      return b.created - a.created;
    });

    const best = allSubscriptions[0];
    if (!best || (priority[best.status] ?? 0) === 0) return null;

    return this.mapSubscription(best, params.ownerId);
  }
}
