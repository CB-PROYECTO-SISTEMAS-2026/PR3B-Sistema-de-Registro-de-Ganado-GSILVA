import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { NotificationType } from '../../generated/prisma/enums';

@Injectable()
export class NotificationService {
  constructor(private readonly prisma: PrismaService) { }

  async notify(
    userId: string,
    actorId: string,
    type: NotificationType,
    title: string,
    message: string,
    activityId?: string,
  ) {
    return this.prisma.notification.create({
      data: { userId, actorId, type, title, message, activityId },
    });
  }

  async createForNovelty(
    actorId: string,
    noveltyId: string,
    recipientIds: string[],
    title: string,
    message: string,
  ) {
    if (!recipientIds.length) {
      return { count: 0 };
    }

    const actor = await this.prisma.user.findUnique({
      where: { id: actorId },
      select: { id: true, firstName: true, lastName: true },
    });

    const data = recipientIds.map((userId) => ({
      userId,
      actorId,
      noveltyId,
      type: 'NOVEDAD' as const,
      title,
      message: `${actor ? `${actor.firstName} ${actor.lastName}` : 'Un usuario'}: ${message}`,
    }));

    return this.prisma.notification.createMany({
      data,
    });
  }

  async listForUser(userId: string, limit = 30) {
    const [items, unreadCount] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: {
          Actor: { select: { id: true, firstName: true, lastName: true } },
          Novelty: { select: { id: true, title: true, type: true } },
        },
      }),
      this.prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ]);

    return {
      items: items.map((notification) => ({
        id: notification.id,
        userId: notification.userId,
        actorId: notification.actorId,
        noveltyId: notification.noveltyId,
        activityId: notification.activityId,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        isRead: notification.isRead,
        createdAt: notification.createdAt.toISOString(),
        updatedAt: notification.updatedAt.toISOString(),
        Actor: notification.Actor
          ? {
            id: notification.Actor.id,
            firstName: notification.Actor.firstName,
            lastName: notification.Actor.lastName,
          }
          : null,
        Novelty: notification.Novelty
          ? {
            id: notification.Novelty.id,
            title: notification.Novelty.title,
            type: notification.Novelty.type,
          }
          : null,
      })),
      unreadCount,
    };
  }

  async markAsRead(userId: string, id: string) {
    const notification = await this.prisma.notification.findFirst({
      where: { id, userId },
    });

    if (!notification) {
      throw new NotFoundException('Notificación no encontrada');
    }

    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true },
      include: {
        Actor: { select: { id: true, firstName: true, lastName: true } },
        Novelty: { select: { id: true, title: true, type: true } },
      },
    });
  }

  async markAllAsRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });

    return {
      count: result.count,
      message: 'Todas las notificaciones fueron marcadas como leídas.',
    };
  }
}
