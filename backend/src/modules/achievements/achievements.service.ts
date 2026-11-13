import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { farmToday } from '../activity/activity-dates';

export const ACHIEVEMENT_CATALOG = [
  { id: 'first-animals', title: 'Primeros pasos', description: 'Registra 10 animales en tu granja', goal: 10, metric: 'animals' },
  { id: 'growing-herd', title: 'Rodeo en crecimiento', description: 'Registra 100 animales en tu granja', goal: 100, metric: 'animals' },
  { id: 'animal-health', title: 'Al día con la salud', description: 'Completa 20 registros de vacunación', goal: 20, metric: 'vaccinations' },
  { id: 'consistent-work', title: 'Constancia en el campo', description: 'Registra actividades en 7 días diferentes', goal: 7, metric: 'activityDays' },
  { id: 'organized-farm', title: 'Organización ejemplar', description: 'Completa 50 actividades', goal: 50, metric: 'completedActivities' },
  { id: 'reproduction', title: 'Meta reproductiva', description: 'Completa 25 eventos reproductivos', goal: 25, metric: 'reproductiveEvents' },
] as const;

export function achievementProgress(counts: Record<(typeof ACHIEVEMENT_CATALOG)[number]['metric'], number>) {
  return ACHIEVEMENT_CATALOG.map((definition) => {
    const progress = counts[definition.metric];
    return { ...definition, progress, percent: Math.min(100, Math.floor(progress / definition.goal * 100)), complete: progress >= definition.goal };
  });
}

@Injectable()
export class AchievementsService {
  constructor(private readonly prisma: PrismaService) {}

  async progress(userId: string) {
    const actor = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true, status: true, userId: true } });
    if (!actor || !['OWNER', 'PARTNER'].includes(actor.role) || actor.status !== 'ACTIVE') throw new ForbiddenException('Los logros están disponibles solo para el administrador o socio');
    if (actor.role === 'PARTNER') userId = actor.userId ?? userId;
    const nextDay = new Date(`${farmToday()}T00:00:00Z`); nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    const completed = { userId, status: 'COMPLETED' as const, Activity: { status: 'COMPLETED' as const }, date: { lt: nextDay } };
    const [animals, vaccinations, activityDates, completedActivities, breedings, calvings, checks, losses] = await Promise.all([
      this.prisma.animal.count({ where: { userId } }),
      this.prisma.vaccination.count({ where: completed }),
      this.prisma.activity.findMany({ where: { userId }, select: { registerDate: true } }),
      this.prisma.activity.count({ where: { userId, status: 'COMPLETED' } }),
      this.prisma.breeding.count({ where: completed }),
      this.prisma.calving.count({ where: completed }),
      this.prisma.pregnancyCheck.count({ where: { userId, Activity: { status: 'COMPLETED' }, date: { lt: nextDay } } }),
      this.prisma.pregnancyLoss.count({ where: completed }),
    ]);
    const activityDays = new Set(activityDates.map((item) => farmToday(item.registerDate))).size;
    const achievements = achievementProgress({ animals, vaccinations, activityDays, completedActivities, reproductiveEvents: breedings + calvings + checks + losses });
    return {
      achievements, completed: achievements.filter((item) => item.complete).length, total: achievements.length,
      calculatedAt: new Date().toISOString(),
      note: 'Progreso calculado con los registros actuales de la granja. La base no guarda desbloqueos ni su fecha: eliminar registros puede reducir el avance. Los días de uso corresponden a días distintos con actividades registradas, no a inicios de sesión ni a una racha consecutiva.',
    };
  }
}
