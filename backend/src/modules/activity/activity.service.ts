import { validateDeadline } from './activity-dates';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { NotificationType } from '../../generated/prisma/enums';
import { NotificationService } from '../notification/notification.service';
import { CreateActivityDto } from './dto/create-activity.dto';
import { UpdateActivityDto } from './dto/update-activity.dto';

@Injectable()
export class ActivityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
  ) { }

  private async ownerId(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, userId: true, role: true } });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return user.role === 'OWNER' ? user.id : (user.userId ?? user.id);
  }

  /** Actividades de la granja: creadas por el dueño o por cualquier miembro. */
  private farmActivityScope(ownerId: string) {
    return {
      User_Activity_userIdToUser: {
        OR: [{ id: ownerId }, { userId: ownerId }],
      },
    };
  }

  private include = {
    User_Activity_userIdToUser: {
      select: { id: true, firstName: true, lastName: true },
    },
    User_Activity_responsibleIdToUser: {
      select: { id: true, firstName: true, lastName: true },
    },
    Animal: { select: { id: true, tag: true, name: true } },
    Corral: { select: { id: true, name: true } },
    ActivityCorral: {
      include: { Corral: { select: { id: true, name: true } } },
    },
    Vaccination: {
      include: {
        Animal: { select: { id: true, tag: true, name: true } },
        VaccinationDetail: {
          include: {
            Vaccine: {
              select: {
                id: true,
                name: true,
                dose: true,
                administrationRoute: true,
              },
            },
          },
        },
      },
    },
    Weighting: {
      include: {
        details: {
          include: { Animal: { select: { id: true, tag: true, name: true } } },
        },
      },
    },
    Breeding: {
      include: {
        Father: { select: { id: true, tag: true, name: true, breed: true } },
        Mother: { select: { id: true, tag: true, name: true, breed: true } },
      },
    },
    Calving: {
      include: {
        Breeding: {
          include: {
            Mother: { select: { id: true, tag: true, name: true } },
            Father: { select: { id: true, tag: true, name: true } },
          },
        },
        Animals: { select: { id: true, tag: true, name: true, gender: true } },
      },
    },
    PregnancyCheck: {
      include: {
        Breeding: {
          include: { Mother: { select: { id: true, tag: true, name: true } } },
        },
      },
    },
    PregnancyLoss: {
      include: {
        Breeding: {
          include: { Mother: { select: { id: true, tag: true, name: true } } },
        },
      },
    },
  } as const;

  async list(userId: string, filters: { priority?: string; category?: string; from?: string; to?: string; mine?: string }) {
    if (filters.from && filters.to && new Date(filters.from) > new Date(filters.to)) throw new BadRequestException('El rango de fechas no es válido');
    const actor = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, userId: true, role: true },
    });
    if (!actor) throw new NotFoundException('Usuario no encontrado');
    const ownerId = await this.ownerId(userId);
    return this.prisma.activity.findMany({
      where: { ...this.farmActivityScope(ownerId), ...(filters.priority ? { priority: filters.priority as never } : {}), ...(filters.category ? { category: filters.category as never } : {}), ...(filters.from || filters.to ? { expirationDate: { ...(filters.from ? { gte: new Date(filters.from) } : {}), ...(filters.to ? { lte: new Date(filters.to) } : {}) } } : {}), ...(!['OWNER', 'PARTNER'].includes(actor.role) || filters.mine === 'true' ? { responsibleId: userId } : {}) },
      include: this.include,
      orderBy: [{ status: 'asc' }, { expirationDate: 'asc' }],
    });
  }

  async create(userId: string, dto: CreateActivityDto) {
    validateDeadline(dto.expirationDate);
    const ownerId = await this.ownerId(userId);
    const actor = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (!actor) throw new NotFoundException('Usuario no encontrado');
    const responsibleId = actor.role === 'OWNER' ? dto.responsibleId : userId;
    const corralIds = [...new Set([...(dto.corralIds ?? []), ...(dto.corralId ? [dto.corralId] : [])])];
    await this.validateLinks(ownerId, responsibleId, dto.animalId, corralIds);
    try {
      const activity = await this.prisma.activity.create({
        data: {
          id: dto.id,
          title: dto.title,
          description: dto.description,
          priority: dto.priority,
          category: dto.category,
          expirationDate: dto.expirationDate ? new Date(dto.expirationDate) : undefined,
          userId,
          responsibleId,
          animalId: dto.animalId,
          corralId: corralIds[0],
          ActivityCorral: { create: corralIds.map((corralId) => ({ corralId })) },
        },
        include: this.include,
      });
      if (responsibleId && responsibleId !== userId) {
        try {
          await this.notificationService.notify(responsibleId, userId, NotificationType.ACTIVIDAD, 'Nueva tarea asignada', `Se te asignó la actividad: ${activity.title}`, activity.id);
        } catch { }
      }
      return activity;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002' && dto.id) {
        const existing = await this.prisma.activity.findFirst({
          where: { id: dto.id, ...this.farmActivityScope(ownerId) },
          include: this.include,
        });
        if (existing) return existing;
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Ya existe una actividad con ese identificador');
      }
      throw error;
    }
  }

  async update(userId: string, id: string, dto: UpdateActivityDto) {
    const ownerId = await this.ownerId(userId);
    const actor = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (!actor) throw new NotFoundException('Usuario no encontrado');
    const existing = await this.prisma.activity.findFirst({
      where: { id, ...this.farmActivityScope(ownerId) },
      include: {
        Vaccination: true,
        Weighting: true,
        Breeding: true,
        Calving: true,
        PregnancyCheck: true,
        PregnancyLoss: true,
      },
    });
    if (!existing) throw new NotFoundException('Actividad no encontrada');
    const isOwner = actor.role === 'OWNER';
    const isCreator = existing.userId === userId;
    const isResponsible = existing.responsibleId === userId;
    const isPlanningChange =
      dto.title !== undefined ||
      dto.description !== undefined ||
      dto.priority !== undefined ||
      dto.category !== undefined ||
      dto.expirationDate !== undefined ||
      dto.responsibleId !== undefined ||
      dto.animalId !== undefined ||
      dto.corralId !== undefined ||
      dto.corralIds !== undefined;
    if (isPlanningChange && !isOwner && !isCreator) {
      throw new ForbiddenException('Solo puedes editar actividades que creaste');
    }
    if (!isPlanningChange && !isOwner && !isCreator && !isResponsible) {
      throw new ForbiddenException('Solo puedes modificar actividades asignadas a ti');
    }
    if (
      dto.category &&
      dto.category !== existing.category &&
      (existing.Vaccination || existing.Weighting || existing.Breeding ||
        existing.Calving || existing.PregnancyCheck || existing.PregnancyLoss)
    ) {
      throw new BadRequestException('No se puede cambiar la categoría de un registro especializado');
    }
    let expirationDate = dto.expirationDate;
    if (expirationDate) {
      const existingDay = existing.expirationDate?.toISOString().slice(0, 10);
      if (expirationDate.slice(0, 10) !== existingDay) {
        try {
          validateDeadline(expirationDate);
        } catch {
          // Sync offline: fecha límite vencida/inválida → no tocar el campo
          expirationDate = undefined;
        }
      }
    }
    const responsibleId =
      dto.responsibleId !== undefined
        ? actor.role === 'OWNER'
          ? dto.responsibleId
          : userId
        : undefined;
    const corralIds = dto.corralIds || (dto.corralId ? [dto.corralId] : undefined);
    await this.validateLinks(ownerId, responsibleId, dto.animalId, corralIds ?? []);
    const updatedActivity = await this.prisma.$transaction(async (tx) => {
      if (dto.status) {
        const note = dto.completionObservation?.trim();
        const observations = (previous: string | null) => note ? [previous, note].filter(Boolean).join('\n') : undefined;
        if (existing.Vaccination) await tx.vaccination.update({ where: { id }, data: { status: dto.status, observation: observations(existing.Vaccination.observation) } });
        if (existing.Weighting) await tx.weighting.update({ where: { id }, data: { status: dto.status, observation: observations(existing.Weighting.observation) } });
        if (existing.Breeding) await tx.breeding.update({ where: { id }, data: { status: dto.status } });
        if (existing.Calving) await tx.calving.update({ where: { id }, data: { status: dto.status, observation: observations(existing.Calving.observation) } });
        if (existing.PregnancyCheck && note) await tx.pregnancyCheck.update({ where: { id }, data: { observation: observations(existing.PregnancyCheck.observation) } });
        if (existing.PregnancyLoss) await tx.pregnancyLoss.update({ where: { id: existing.PregnancyLoss.id }, data: { status: dto.status, observation: observations(existing.PregnancyLoss.observation) } });
      }
      if (corralIds) await tx.activityCorral.deleteMany({ where: { activityId: id } });
      return tx.activity.update({
        where: { id },
        data: {
          title: dto.title,
          description:
            existing.Breeding && dto.status === 'COMPLETED' && dto.completionObservation?.trim()
              ? [dto.description ?? existing.description, dto.completionObservation.trim()].filter(Boolean).join('\n')
              : dto.description,
          priority: dto.priority,
          category: dto.category,
          status: dto.status,
          expirationDate: expirationDate ? new Date(expirationDate) : undefined,
          responsibleId,
          animalId: dto.animalId,
          corralId: corralIds?.[0],
          ...(corralIds ? { ActivityCorral: { create: corralIds.map((corralId) => ({ corralId })) } } : {}),
        },
        include: this.include,
      });
    });
    if (responsibleId && responsibleId !== userId && responsibleId !== existing.responsibleId) {
      try {
        await this.notificationService.notify(responsibleId, userId, NotificationType.ACTIVIDAD, 'Nueva tarea asignada', `Se te asignó la actividad: ${updatedActivity.title}`, updatedActivity.id);
      } catch { }
    }
    return updatedActivity;
  }

  async remove(userId: string, id: string) {
    const ownerId = await this.ownerId(userId);
    const actor = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (!actor) throw new NotFoundException('Usuario no encontrado');
    const activity = await this.prisma.activity.findFirst({
      where: { id, ...this.farmActivityScope(ownerId) },
      select: { id: true, userId: true },
    });
    if (!activity) throw new NotFoundException('Actividad no encontrada');
    if (actor.role !== 'OWNER' && activity.userId !== userId) {
      throw new ForbiddenException('Solo puedes eliminar actividades que creaste');
    }
    await this.prisma.$transaction(async (tx) => {
      // Parto: los terneros nacidos se crearon con este registro; se eliminan juntos.
      const calving = await tx.calving.findFirst({
        where: { id, userId: ownerId },
        select: { id: true },
      });
      if (calving) {
        await tx.animal.deleteMany({ where: { calvingId: id, userId: ownerId } });
      }
      await tx.activity.delete({ where: { id } });
    });
    return { message: 'Actividad eliminada correctamente' };
  }

  private async validateLinks(ownerId: string, responsibleId?: string, animalId?: string, corralIds: string[] = []) {
    const [responsible, animal, corrals] = await Promise.all([
      responsibleId ? this.prisma.user.findFirst({ where: { id: responsibleId, status: 'ACTIVE', OR: [{ id: ownerId }, { userId: ownerId }] } }) : null,
      animalId ? this.prisma.animal.findFirst({ where: { id: animalId, userId: ownerId } }) : null,
      corralIds.length ? this.prisma.corral.findMany({ where: { id: { in: corralIds }, userId: ownerId }, select: { id: true } }) : [],
    ]);
    if (responsibleId && !responsible) throw new NotFoundException('Responsable no pertenece a la granja');
    if (animalId && !animal) throw new NotFoundException('Animal no pertenece a la granja');
    if (corrals.length !== corralIds.length) throw new NotFoundException('Uno o más corrales no pertenecen a la granja');
  }
}
