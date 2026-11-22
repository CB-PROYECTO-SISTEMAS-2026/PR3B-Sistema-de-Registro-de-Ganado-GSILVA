import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async workspace(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, userId: true, role: true },
    });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    const ownerId = user.role === 'OWNER' ? user.id : (user.userId ?? user.id);
    const [tasks, reports] = await Promise.all([
      this.prisma.activity.findMany({
        where: {
          responsibleId: userId,
          User_Activity_userIdToUser: {
            OR: [{ id: ownerId }, { userId: ownerId }],
          },
        },
        select: {
          id: true,
          title: true,
          description: true,
          status: true,
          priority: true,
          category: true,
          expirationDate: true,
        },
        orderBy: [{ expirationDate: 'asc' }, { registerDate: 'desc' }],
      }),
      this.prisma.report.count({ where: { ownerId, uploadedById: userId } }),
    ]);
    return {
      tasks,
      reports,
      metrics: {
        pending: tasks.filter((item) => item.status === 'PENDING').length,
        completed: tasks.filter((item) => item.status === 'COMPLETED').length,
      },
    };
  }

  async summary(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, userId: true, role: true },
    });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    if (!['OWNER', 'PARTNER'].includes(user.role))
      throw new ForbiddenException(
        'El resumen administrativo es exclusivo del administrador o socio',
      );
    const ownerId = user.role === 'OWNER' ? user.id : (user.userId ?? user.id);
    const [
      animals,
      corrals,
      pending,
      myTasks,
      created,
      recent,
      pregnancyChecks,
    ] = await Promise.all([
      this.prisma.animal.count({
        where: { userId: ownerId, status: 'ACTIVE' },
      }),
      this.prisma.corral.findMany({
        where: { userId: ownerId, status: 'ACTIVE' },
        select: {
          id: true,
          name: true,
          size: true,
          capacity: true,
          _count: { select: { Animal: true } },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.activity.count({
        where: {
          status: 'PENDING',
          User_Activity_userIdToUser: {
            OR: [{ id: ownerId }, { userId: ownerId }],
          },
        },
      }),
      this.prisma.activity.findMany({
        where: {
          responsibleId: userId,
          status: 'PENDING',
          User_Activity_userIdToUser: {
            OR: [{ id: ownerId }, { userId: ownerId }],
          },
        },
        orderBy: { expirationDate: 'asc' },
        take: 5,
        select: {
          id: true,
          title: true,
          priority: true,
          category: true,
          expirationDate: true,
        },
      }),
      this.prisma.activity.findMany({
        where: {
          status: 'PENDING',
          User_Activity_userIdToUser: {
            OR: [{ id: ownerId }, { userId: ownerId }],
          },
        },
        orderBy: { expirationDate: 'asc' },
        take: 5,
        select: {
          id: true,
          title: true,
          priority: true,
          category: true,
          expirationDate: true,
          responsibleId: true,
        },
      }),
      this.prisma.activity.findMany({
        where: {
          User_Activity_userIdToUser: {
            OR: [{ id: ownerId }, { userId: ownerId }],
          },
        },
        orderBy: { registerDate: 'desc' },
        take: 8,
        include: {
          User_Activity_responsibleIdToUser: {
            select: { firstName: true, lastName: true },
          },
        },
      }),
      this.prisma.pregnancyCheck.findMany({
        where: {
          userId: ownerId,
          date: { lte: new Date() },
          Activity: { status: 'COMPLETED' },
        },
        select: { diagnosis: true },
      }),
    ]);
    const positiveChecks = pregnancyChecks.filter(
      (check) => check.diagnosis === 'PREGNANT',
    ).length;
    return {
      metrics: {
        totalAnimals: animals,
        pendingActivities: pending,
        pregnancyRate: pregnancyChecks.length
          ? Math.round((positiveChecks / pregnancyChecks.length) * 100)
          : 0,
      },
      corrals,
      tasks: { mine: myTasks, created, all: recent },
    };
  }
}
