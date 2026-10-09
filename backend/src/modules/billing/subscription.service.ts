import { Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { Subscription } from '../../generated/prisma/client';

export const DEFAULT_PLAN_KEY = 'esencial';

@Injectable()
export class SubscriptionService {
  constructor(private readonly prisma: PrismaService) {}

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
