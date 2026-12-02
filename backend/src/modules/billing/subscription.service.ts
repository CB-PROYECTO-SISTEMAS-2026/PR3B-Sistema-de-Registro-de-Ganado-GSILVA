import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { env } from '../../config/env.config';
import type { Subscription } from '../../generated/prisma/client';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import type { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { PaymentProvider, type PriceSpec, type ProviderSubscription } from './payment-provider';
import { PlanAccessService } from './plan-access.service';

@Injectable()
export class SubscriptionService {
  private readonly logger = new Logger(SubscriptionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentProvider,
    private readonly planAccess: PlanAccessService,
  ) {}

  async checkout(user: AuthenticatedUser, dto: CreateSubscriptionDto): Promise<{ url: string }> {
    this.assertOwner(user);
    await this.reconcileWithProvider(user.id, user.email);

    const current = await this.prisma.userSubscription.findUnique({
      where: { currentUserId: user.id },
      include: { Subscription: true },
    });
    if (current?.stripeSubscriptionId && current.stripeCustomerId) {
      return this.changePlan(user, dto);
    }

    const { priceKey, priceSpec } = await this.resolvePriceSpec(dto);

    const url = await this.payments.createCheckout({
      ownerId: user.id,
      email: user.email,
      customerId: await this.findCustomerId(user.id),
      priceKey,
      priceSpec,
      billingPeriod: dto.billingPeriod,
      successUrl: `${env.frontendUrl}/subscription?checkout=success`,
      cancelUrl: `${env.frontendUrl}/subscription?checkout=cancel`,
    });
    return { url };
  }

  async portal(user: AuthenticatedUser): Promise<{ url: string }> {
    this.assertOwner(user);
    await this.reconcileWithProvider(user.id, user.email);
    const customerId = await this.findCustomerId(user.id);
    if (!customerId) throw new BadRequestException('Todavía no tenés una suscripción para administrar');
    const availablePriceSpecs = await this.availablePriceSpecs();
    const url = await this.payments.createPortal({
      customerId,
      returnUrl: this.portalReturnUrl(),
      availablePriceKeys: availablePriceSpecs.map((spec) => spec.priceKey),
      availablePriceSpecs,
    });
    return { url };
  }

  async changePlan(user: AuthenticatedUser, dto: CreateSubscriptionDto): Promise<{ url: string }> {
    this.assertOwner(user);
    await this.reconcileWithProvider(user.id, user.email);
    const current = await this.prisma.userSubscription.findUnique({
      where: { currentUserId: user.id },
      include: { Subscription: true },
    });
    if (!current?.stripeSubscriptionId || !current.stripeCustomerId) {
      return this.checkout(user, dto);
    }
    if (current.Subscription.key === dto.planKey && current.billingPeriod === dto.billingPeriod) {
      throw new BadRequestException('Ya estás en ese plan');
    }
    const { priceKey, priceSpec } = await this.resolvePriceSpec(dto);
    const availablePriceSpecs = await this.availablePriceSpecs();

    const url = await this.payments.createPortal({
      customerId: current.stripeCustomerId,
      returnUrl: this.portalReturnUrl(),
      availablePriceKeys: availablePriceSpecs.map((spec) => spec.priceKey),
      availablePriceSpecs,
      change: { subscriptionId: current.stripeSubscriptionId, priceKey, priceSpec },
    });

    if (url === this.portalReturnUrl()) {
      await this.reconcileWithProvider(user.id, user.email);
    }

    return { url };
  }

  async cancel(user: AuthenticatedUser): Promise<{ canceled: boolean; endDate: Date | null }> {
    this.assertOwner(user);
    await this.reconcileWithProvider(user.id, user.email);
    const current = await this.prisma.userSubscription.findUnique({
      where: { currentUserId: user.id },
      include: { Subscription: true },
    });
    if (!current?.stripeSubscriptionId) {
      throw new BadRequestException('No tenés una suscripción activa para cancelar');
    }
    if (current.cancelAtPeriodEnd) {
      throw new BadRequestException('Tu suscripción ya está programada para cancelarse al final del período');
    }

    const remote = await this.payments.cancelSubscription(current.stripeSubscriptionId);
    await this.upsertProviderSubscription({
      ...remote,
      ownerId: remote.ownerId ?? user.id,
    });

    return { canceled: true, endDate: remote.endDate };
  }

  private assertOwner(user: AuthenticatedUser) {
    if (user.role !== 'OWNER') throw new ForbiddenException('Solo el dueño de la granja puede administrar la suscripción');
  }

  private async resolvePriceSpec(dto: CreateSubscriptionDto): Promise<{ priceKey: string; priceSpec: PriceSpec }> {
    const plan = await this.prisma.subscription.findFirst({ where: { key: dto.planKey, status: 'ACTIVE' } });
    if (!plan) throw new NotFoundException('Plan no encontrado');
    const isYearly = dto.billingPeriod === 'YEARLY';
    const priceKey = isYearly ? plan.stripeYearPriceKey : plan.stripeMonthPriceKey;
    if (!priceKey) throw new BadRequestException('Este plan no requiere pago');
    const amount = isYearly ? Number(plan.yearPrice) : Number(plan.monthPrice);
    return {
      priceKey,
      priceSpec: {
        priceKey,
        planKey: plan.key,
        planName: plan.name,
        unitAmountCents: Math.round(amount * 100),
        interval: isYearly ? 'year' : 'month',
      },
    };
  }

  private async findCustomerId(ownerId: string) {
    const row = await this.prisma.userSubscription.findFirst({ where: { userId: ownerId, stripeCustomerId: { not: null } }, orderBy: { registerDate: 'desc' }, select: { stripeCustomerId: true } });
    return row?.stripeCustomerId ?? null;
  }

  private async availablePriceSpecs(): Promise<PriceSpec[]> {
    const plans = await this.prisma.subscription.findMany({ where: { status: 'ACTIVE' } });
    const specs: PriceSpec[] = [];
    for (const plan of plans) {
      if (plan.stripeMonthPriceKey && Number(plan.monthPrice) > 0) {
        specs.push({
          priceKey: plan.stripeMonthPriceKey,
          planKey: plan.key,
          planName: plan.name,
          unitAmountCents: Math.round(Number(plan.monthPrice) * 100),
          interval: 'month',
        });
      }
      if (plan.stripeYearPriceKey && Number(plan.yearPrice) > 0) {
        specs.push({
          priceKey: plan.stripeYearPriceKey,
          planKey: plan.key,
          planName: plan.name,
          unitAmountCents: Math.round(Number(plan.yearPrice) * 100),
          interval: 'year',
        });
      }
    }
    return specs;
  }

  private portalReturnUrl() {
    return `${env.frontendUrl}/subscription?portal=return`;
  }

  async handleWebhook(rawBody: Buffer | undefined, signature: string | undefined) {
    if (!rawBody || !signature) throw new BadRequestException('Webhook sin firma');
    const event = this.payments.parseWebhook(rawBody, signature);
    if (event.kind === 'ignored') return { received: true };
    if (await this.prisma.stripeEvent.findUnique({ where: { id: event.id } })) return { received: true };

    const row = await this.syncSubscription(event.subscriptionId);
    if (event.kind === 'payment' && row) {
      const data = { amount: event.amount, currency: event.currency, status: event.status, paidAt: event.paidAt };
      await this.prisma.payment.upsert({
        where: { stripeInvoiceId: event.invoiceId },
        create: { ...data, stripeInvoiceId: event.invoiceId, userId: row.userId, userSubscriptionId: row.id },
        update: data,
      });
    }

    await this.prisma.stripeEvent.upsert({ where: { id: event.id }, create: { id: event.id, type: event.type }, update: {} });
    return { received: true };
  }

  private async syncSubscription(subscriptionId: string) {
    const remote = await this.payments.getSubscription(subscriptionId);
    return this.upsertProviderSubscription(remote);
  }

  private async upsertProviderSubscription(remote: ProviderSubscription) {
    if (!remote.ownerId || !remote.priceKey || !remote.billingPeriod || !remote.status) {
      this.logger.warn(`Suscripción ${remote.id} ignorada: faltan datos o está incompleta`);
      return null;
    }
    const plan = await this.prisma.subscription.findFirst({ where: { OR: [{ stripeMonthPriceKey: remote.priceKey }, { stripeYearPriceKey: remote.priceKey }] } });
    if (!plan) {
      this.logger.warn(`Suscripción ${remote.id} con precio desconocido: ${remote.priceKey}`);
      return null;
    }

    const isCurrent = remote.status === 'ACTIVE' || remote.status === 'PAST_DUE';
    const data = {
      userId: remote.ownerId,
      currentUserId: isCurrent ? remote.ownerId : null,
      subscriptionId: plan.id,
      billingPeriod: remote.billingPeriod,
      status: remote.status,
      startDate: remote.startDate,
      endDate: remote.endDate,
      cancelAtPeriodEnd: remote.cancelAtPeriodEnd,
      stripeCustomerId: remote.customerId,
    };

    return this.prisma.$transaction(async (tx) => {
      if (isCurrent) {
        await tx.userSubscription.updateMany({ where: { currentUserId: remote.ownerId, NOT: { stripeSubscriptionId: remote.id } }, data: { currentUserId: null } });
      }
      return tx.userSubscription.upsert({
        where: { stripeSubscriptionId: remote.id },
        create: { ...data, stripeSubscriptionId: remote.id },
        update: data,
      });
    });
  }

  private async reconcileWithProvider(ownerId: string, knownEmail?: string) {
    try {
      const email =
        knownEmail ??
        (await this.prisma.user.findUnique({ where: { id: ownerId }, select: { email: true } }))?.email;
      if (!email) return;

      const customerId = await this.findCustomerId(ownerId);
      const remote = await this.payments.findLatestCustomerSubscription({
        customerId,
        email,
        ownerId,
      });
      if (remote) {
        await this.upsertProviderSubscription(remote);
      }
    } catch (error) {
      this.logger.warn(
        `No se pudo sincronizar la suscripción desde Stripe para ${ownerId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async plans() {
    const plans = await this.prisma.subscription.findMany({ where: { status: 'ACTIVE' }, orderBy: { sortOrder: 'asc' } });
    return plans.map((plan) => this.toPlan(plan));
  }

  async me(userId: string) {
    const initialAccess = await this.planAccess.getAccess(userId);
    await this.reconcileWithProvider(initialAccess.ownerId);
    const { ownerId, plan, subscription: current } = await this.planAccess.getAccess(userId);
    const usage = await this.planAccess.countUsage(ownerId);
    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);
    const aiUsed = await this.prisma.chatMessage.count({
      where: {
        ownerId,
        role: 'USER',
        registerDate: { gte: startOfMonth },
      },
    });

    return {
      plan: this.toPlan(plan),
      subscription: current
        ? { status: current.status, billingPeriod: current.billingPeriod, startDate: current.startDate, endDate: current.endDate, cancelAtPeriodEnd: current.cancelAtPeriodEnd }
        : null,
      usage: {
        animals: { used: usage.animals, limit: plan.maxAnimals },
        users: { used: usage.users, limit: plan.maxUsers },
        corrals: { used: usage.corrals, limit: plan.maxCorrals },
        aiMessages: { used: aiUsed, limit: plan.maxAiMessages },
      },
    };
  }

  private toPlan(plan: Subscription) {
    return {
      id: plan.id,
      key: plan.key,
      name: plan.name,
      description: plan.description,
      monthPrice: Number(plan.monthPrice),
      yearPrice: Number(plan.yearPrice),
      maxAnimals: plan.maxAnimals,
      maxUsers: plan.maxUsers,
      maxCorrals: plan.maxCorrals,
      maxAiMessages: plan.maxAiMessages,
      features: plan.features,
      isFree: Number(plan.monthPrice) === 0,
    };
  }
}
