import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, userId: true, role: true } });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    const ownerId = user.role === 'OWNER' ? user.id : (user.userId ?? user.id);
    const [animals, corrals, pending, myTasks, created, recent, completedPregnancyChecks] = await Promise.all([
      this.prisma.animal.count({ where: { userId: ownerId, status: 'ACTIVE' } }),
      this.prisma.corral.findMany({ where: { userId: ownerId, status: 'ACTIVE' }, select: { id: true, name: true, size: true, capacity: true, _count: { select: { Animal: true } } }, orderBy: { name: 'asc' } }),
      this.prisma.activity.count({ where: { userId: ownerId, status: 'PENDING' } }),
      this.prisma.activity.findMany({ where: { responsibleId: userId, status: 'PENDING' }, orderBy: { expirationDate: 'asc' }, take: 5, select: { id: true, title: true, priority: true, category: true, expirationDate: true } }),
      this.prisma.activity.findMany({ where: { userId: ownerId, status: 'PENDING' }, orderBy: { expirationDate: 'asc' }, take: 5, select: { id: true, title: true, priority: true, category: true, expirationDate: true, responsibleId: true } }),
      this.prisma.activity.findMany({ where: { userId: ownerId }, orderBy: { registerDate: 'desc' }, take: 8, include: { User_Activity_responsibleIdToUser: { select: { firstName: true, lastName: true } } } }),
      this.prisma.activity.count({ where: { userId: ownerId, category: 'PREGNANCY_CHECK', status: 'COMPLETED' } }),
    ]);
    const pregnancyChecks = await this.prisma.activity.count({ where: { userId: ownerId, category: 'PREGNANCY_CHECK' } });
    return { metrics: { totalAnimals: animals, pendingActivities: pending, pregnancyRate: pregnancyChecks ? Math.round((completedPregnancyChecks / pregnancyChecks) * 100) : 0 }, corrals, tasks: { mine: myTasks, created, all: recent } };
  }
}
