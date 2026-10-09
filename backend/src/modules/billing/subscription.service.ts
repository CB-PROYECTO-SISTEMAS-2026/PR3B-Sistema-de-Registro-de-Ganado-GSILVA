import { BadRequestException, ConflictException, ForbiddenException, Injectable, InternalServerErrorException, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { env } from '../../config/env.config';
import type { Subscription } from '../../generated/prisma/client';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import type { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { PaymentProvider } from './payment-provider';

export const DEFAULT_PLAN_KEY = 'esencial';

@Injectable()
export class SubscriptionService {
  private readonly logger = new Logger(SubscriptionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentProvider,
  ) {}

  async checkout(user: AuthenticatedUser, dto: CreateSubscriptionDto) {
    this.assertOwner(user);
    const priceKey = await this.resolvePriceKey(dto);

    const current = await this.prisma.userSubscription.findUnique({ where: { currentUserId: user.id } });
    if (current) throw new ConflictException('Ya tenés una suscripción activa. Para cambiar de plan usá "Administrar suscripción".');

    const url = await this.payments.createCheckout({
      ownerId: user.id,
      email: user.email,
      customerId: await this.findCustomerId(user.id),
      priceKey,
      billingPeriod: dto.billingPeriod,
      successUrl: `${env.frontendUrl}/subscription?checkout=success`,
      cancelUrl: `${env.frontendUrl}/subscription?checkout=cancel`,
    });
    return { url };
  }

  async portal(user: AuthenticatedUser) {
    this.assertOwner(user);
    const customerId = await this.findCustomerId(user.id);
    if (!customerId) throw new BadRequestException('Todavía no tenés una suscripción para administrar');
    const url = await this.payments.createPortal({ customerId, returnUrl: this.portalReturnUrl(), availablePriceKeys: await this.availablePriceKeys() });
    return { url };
  }

  async changePlan(user: AuthenticatedUser, dto: CreateSubscriptionDto) {
    this.assertOwner(user);
    const current = await this.prisma.userSubscription.findUnique({ where: { currentUserId: user.id }, include: { Subscription: true } });
    if (!current?.stripeSubscriptionId || !current.stripeCustomerId) throw new BadRequestException('No tenés una suscripción activa para cambiar');
    if (current.Subscription.key === dto.planKey && current.billingPeriod === dto.billingPeriod) throw new BadRequestException('Ya estás en ese plan');
    const priceKey = await this.resolvePriceKey(dto);

    const url = await this.payments.createPortal({
      customerId: current.stripeCustomerId,
      returnUrl: this.portalReturnUrl(),
      availablePriceKeys: await this.availablePriceKeys(),
      change: { subscriptionId: current.stripeSubscriptionId, priceKey },
    });
    return { url };
  }

  private assertOwner(user: AuthenticatedUser) {
    if (user.role !== 'OWNER') throw new ForbiddenException('Solo el dueño de la granja puede administrar la suscripción');
  }

  private async resolvePriceKey(dto: CreateSubscriptionDto) {
    const plan = await this.prisma.subscription.findFirst({ where: { key: dto.planKey, status: 'ACTIVE' } });
    if (!plan) throw new NotFoundException('Plan no encontrado');
    const priceKey = dto.billingPeriod === 'YEARLY' ? plan.stripeYearPriceKey : plan.stripeMonthPriceKey;
    if (!priceKey) throw new BadRequestException('Este plan no requiere pago');
    return priceKey;
  }

  private async findCustomerId(ownerId: string) {
    const row = await this.prisma.userSubscription.findFirst({ where: { userId: ownerId, stripeCustomerId: { not: null } }, orderBy: { registerDate: 'desc' }, select: { stripeCustomerId: true } });
    return row?.stripeCustomerId ?? null;
  }

  private async availablePriceKeys() {
    const plans = await this.prisma.subscription.findMany({ where: { status: 'ACTIVE' }, select: { stripeMonthPriceKey: true, stripeYearPriceKey: true } });
    return plans.flatMap((plan) => [plan.stripeMonthPriceKey, plan.stripeYearPriceKey]).filter((key): key is string => Boolean(key));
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
    if (!remote.ownerId || !remote.priceKey || !remote.billingPeriod || !remote.status) {
      this.logger.warn(`Suscripción ${subscriptionId} ignorada: faltan datos o está incompleta`);
      return null;
    }
    const plan = await this.prisma.subscription.findFirst({ where: { OR: [{ stripeMonthPriceKey: remote.priceKey }, { stripeYearPriceKey: remote.priceKey }] } });
    if (!plan) {
      this.logger.warn(`Suscripción ${subscriptionId} con precio desconocido: ${remote.priceKey}`);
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

  async plans() {
    const plans = await this.prisma.subscription.findMany({ where: { status: 'ACTIVE' }, orderBy: { sortOrder: 'asc' } });
    return plans.map((plan) => this.toPlan(plan));
  }

  async me(userId: string) {
    const ownerId = await this.resolveOwnerId(userId);
    const [current, animals, workers, corrals] = await Promise.all([
      this.prisma.userSubscription.findUnique({ where: { currentUserId: ownerId }, include: { Subscription: true } }),
      this.prisma.animal.count({ where: { userId: ownerId, status: 'ACTIVE' } }),
      this.prisma.user.count({ where: { userId: ownerId, status: 'ACTIVE' } }),
      this.prisma.corral.count({ where: { userId: ownerId, status: 'ACTIVE' } }),
    ]);
    const plan = current?.Subscription ?? (await this.defaultPlan());

    return {
      plan: this.toPlan(plan),
      subscription: current
        ? { status: current.status, billingPeriod: current.billingPeriod, startDate: current.startDate, endDate: current.endDate, cancelAtPeriodEnd: current.cancelAtPeriodEnd }
        : null,
      usage: {
        animals: { used: animals, limit: plan.maxAnimals },
        users: { used: workers + 1, limit: plan.maxUsers },
        corrals: { used: corrals, limit: plan.maxCorrals },
        aiMessages: { used: 0, limit: plan.maxAiMessages },
      },
    };
  }

  async resolveOwnerId(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, userId: true, role: true } });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return user.role === 'OWNER' ? user.id : (user.userId ?? user.id);
  }

  private async defaultPlan() {
    const plan = await this.prisma.subscription.findUnique({ where: { key: DEFAULT_PLAN_KEY } });
    if (!plan) throw new InternalServerErrorException('No existe el plan por defecto. Ejecutá npm run seed.');
    return plan;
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
