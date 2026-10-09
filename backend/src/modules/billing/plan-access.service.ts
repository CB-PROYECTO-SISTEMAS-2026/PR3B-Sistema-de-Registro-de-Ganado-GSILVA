import { ForbiddenException, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { Subscription } from '../../generated/prisma/client';
import type { PlanFeature } from '../../generated/prisma/enums';

export const DEFAULT_PLAN_KEY = 'esencial';

export const featureNames: Record<PlanFeature, string> = {
  OFFLINE: 'el modo offline',
  REPRODUCTION: 'el módulo de reproducción',
  TASKS: 'la asignación de tareas',
  FINANCE: 'el módulo de finanzas',
};

@Injectable()
export class PlanAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async resolveOwnerId(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, userId: true, role: true } });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return user.role === 'OWNER' ? user.id : (user.userId ?? user.id);
  }

  async getAccess(userId: string) {
    const ownerId = await this.resolveOwnerId(userId);
    const current = await this.prisma.userSubscription.findUnique({ where: { currentUserId: ownerId }, include: { Subscription: true } });
    const plan = current?.Subscription ?? (await this.defaultPlan());
    return { ownerId, plan, subscription: current };
  }

  async hasFeature(userId: string, feature: PlanFeature) {
    const { plan } = await this.getAccess(userId);
    return plan.features.includes(feature);
  }

  async assertFeature(userId: string, feature: PlanFeature) {
    const { plan } = await this.getAccess(userId);
    if (plan.features.includes(feature)) return;
    const required = await this.cheapestPlanWith(feature);
    const suggestion = required ? ` Está disponible desde el plan ${required.name}.` : '';
    throw new ForbiddenException(`Tu plan ${plan.name} no incluye ${featureNames[feature]}.${suggestion}`);
  }

  async assertAiQuota(userId: string, usedThisMonth: number) {
    const { plan } = await this.getAccess(userId);
    if (usedThisMonth < plan.maxAiMessages) return;
    throw new ForbiddenException(`Alcanzaste el límite de ${plan.maxAiMessages} mensajes del asistente IA de tu plan ${plan.name} este mes.`);
  }

  async defaultPlan() {
    const plan = await this.prisma.subscription.findUnique({ where: { key: DEFAULT_PLAN_KEY } });
    if (!plan) throw new InternalServerErrorException('No existe el plan por defecto. Ejecutá npm run seed.');
    return plan;
  }

  private cheapestPlanWith(feature: PlanFeature): Promise<Subscription | null> {
    return this.prisma.subscription.findFirst({ where: { status: 'ACTIVE', features: { has: feature } }, orderBy: { sortOrder: 'asc' } });
  }
}
