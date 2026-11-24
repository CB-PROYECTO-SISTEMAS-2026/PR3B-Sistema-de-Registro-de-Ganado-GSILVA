import { UpdateActivityFieldsDto } from './dto/update-activity-fields.dto';
import { ActivityFieldsDto } from './dto/activity-fields.dto';
import { farmToday, validateDeadline, validateRecordDate } from '../activity/activity-dates';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import ExcelJS from 'exceljs';
import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { PrismaService } from '../../common/prisma/prisma.service';
import { ActivityCategory, ActivityStatus, AnimalCategory, BreedingState, BreedingType, Status, VaccineType } from '../../generated/prisma/enums';
import { CreateVaccineDto } from './dto/create-vaccine.dto';
import { ListAnimalQueryDto } from '../herd/dto/list-animal-query.dto';
import { CreateVaccinationDto } from './dto/create-vaccination.dto';
import { CreateWeightingDto } from './dto/create-weighting.dto';
import { CreateArtificialInseminationDto } from './dto/create-artificial-insemination.dto';
import { UpdateVaccinationDto } from './dto/update-vaccination.dto';
import { UpdateWeightingDto } from './dto/update-weighting.dto';
import { UpdateBreedingDto } from './dto/update-breeding.dto';
import { CreateCalvingDto } from './dto/create-calving.dto';
import { CreatePregnancyCheckDto } from './dto/create-pregnancy-check.dto';
import { CreatePregnancyLossDto } from './dto/create-pregnancy-loss.dto';
import {
  UpdateCalvingDto,
  UpdatePregnancyCheckDto,
  UpdatePregnancyLossDto,
} from './dto/update-reproductive-record.dto';

const VACCINE_NAMES: Record<VaccineType, string> = {
  BRUCELOSIS: 'Brucelosis',
  FIEBRE_AFTOSA: 'Fiebre aftosa',
  CARBUNCO: 'Carbunco',
  IBR_DVB: 'IBR/DVB',
  LEPTOSPIROSIS: 'Leptospirosis',
  CLOSTRIDIOSIS: 'Clostridiosis',
};

interface WeightingImportRow {
  rowNumber: number;
  tag: string;
  weight: number;
  date: Date | null;
  observation: string | null;
}

export interface ImportReport {
  totalRows: number;
  successCount: number;
  errorCount: number;
  errors: { row: number; reason: string }[];
}

@Injectable()
export class LivestockRecordsService {
  constructor(private readonly prisma: PrismaService) {}

  private farmActivityScope(ownerId: string) {
    return {
      User_Activity_userIdToUser: {
        OR: [{ id: ownerId }, { userId: ownerId }],
      },
    };
  }

  private async activityFields(userId: string, ownerId: string, dto: ActivityFieldsDto) {
    const planned = dto.id && dto.expirationDate ? await this.prisma.activity.findFirst({ where: { id: dto.id, ...this.farmActivityScope(ownerId) }, select: { expirationDate: true } }) : null;
    let expirationDate = dto.expirationDate;
    // Sync offline de clínicos COMPLETED: si la fecha límite ya venció o es inválida,
    // no bloquear el alta — se omite (null) en lugar de 400.
    if (expirationDate) {
      const sameAsPlanned =
        planned?.expirationDate &&
        planned.expirationDate.toISOString().slice(0, 10) === expirationDate.slice(0, 10);
      if (!sameAsPlanned) {
        try {
          validateDeadline(expirationDate);
        } catch {
          expirationDate = undefined;
        }
      }
    }
    const responsibleId = userId === ownerId ? dto.responsibleId : userId;
    if (responsibleId) {
      const responsible = await this.prisma.user.findFirst({
        where: { id: responsibleId, status: Status.ACTIVE, OR: [{ id: ownerId }, { userId: ownerId }] },
        select: { id: true },
      });
      if (!responsible) throw new NotFoundException('Responsable no pertenece a la granja o no está activo');
    }
    return {
      clientId: dto.id,
      title: dto.title.trim(),
      description: dto.description?.trim() || null,
      priority: dto.priority,
      expirationDate: expirationDate ? new Date(expirationDate) : null,
      responsibleId,
    };
  }

  private activityCreateData(
    fields: Awaited<ReturnType<LivestockRecordsService['activityFields']>>,
    extra: Record<string, unknown>,
    options?: { useClientId?: boolean },
  ) {
    const { clientId, ...fieldData } = fields;
    return {
      ...fieldData,
      ...extra,
      ...(options?.useClientId !== false && clientId ? { id: clientId } : {}),
    } as Parameters<PrismaService['activity']['create']>[0]['data'];
  }

  /**
   * Si `fields.clientId` apunta a una Activity PENDING de la granja (sin registro clínico),
   * la completa y reutiliza su id. Si no existe, crea una Activity COMPLETED nueva.
   */
  private async createOrClaimActivity(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    userId: string,
    ownerId: string,
    fields: Awaited<ReturnType<LivestockRecordsService['activityFields']>>,
    category: ActivityCategory,
    extra: Record<string, unknown>,
    options?: { useClientId?: boolean },
  ) {
    const { clientId, ...fieldData } = fields;
    const useClientId = options?.useClientId !== false && Boolean(clientId);

    if (useClientId && clientId) {
      const existing = await tx.activity.findFirst({
        where: { id: clientId, ...this.farmActivityScope(ownerId) },
        select: {
          id: true,
          status: true,
          category: true,
          responsibleId: true,
          Vaccination: { select: { id: true } },
          Weighting: { select: { id: true } },
          Breeding: { select: { id: true } },
          Calving: { select: { id: true } },
          PregnancyCheck: { select: { id: true } },
          PregnancyLoss: { select: { id: true } },
        },
      });

      if (existing) {
        const hasClinical = Boolean(
          existing.Vaccination ||
            existing.Weighting ||
            existing.Breeding ||
            existing.Calving ||
            existing.PregnancyCheck ||
            existing.PregnancyLoss,
        );
        if (hasClinical) {
          throw new ConflictException('Esta actividad ya tiene un registro clínico');
        }
        if (existing.category !== category) {
          throw new BadRequestException('La categoría de la actividad no coincide con el registro');
        }
        if (
          existing.status !== ActivityStatus.PENDING &&
          existing.status !== ActivityStatus.COMPLETED
        ) {
          throw new ConflictException('La actividad no está disponible para completar');
        }
        const actor = await tx.user.findUnique({ where: { id: userId }, select: { role: true } });
        if (actor?.role !== 'OWNER' && existing.responsibleId !== userId) {
          throw new ForbiddenException('Solo puedes completar actividades asignadas a ti');
        }
        await tx.activity.update({
          where: { id: clientId },
          data: {
            ...fieldData,
            ...extra,
            category,
            status: ActivityStatus.COMPLETED,
          },
        });
        return { id: clientId };
      }
    }

    const activity = await tx.activity.create({
      data: this.activityCreateData(
        fields,
        {
          category,
          status: ActivityStatus.COMPLETED,
          userId,
          ...extra,
        },
        options,
      ),
    });
    return { id: activity.id };
  }

  private async updatedActivityFields(userId: string, ownerId: string, id: string, dto: UpdateActivityFieldsDto) {
    if (dto.expirationDate) {
      const existing = await this.prisma.activity.findUnique({ where: { id }, select: { expirationDate: true } });
      if (dto.expirationDate.slice(0, 10) !== existing?.expirationDate?.toISOString().slice(0, 10)) validateDeadline(dto.expirationDate);
    }
    if (dto.title !== undefined && !dto.title.trim()) throw new BadRequestException('El título es obligatorio');
    const responsibleId = userId === ownerId ? dto.responsibleId : userId;
    if (responsibleId) {
      const responsible = await this.prisma.user.findFirst({ where: { id: responsibleId, status: Status.ACTIVE, OR: [{ id: ownerId }, { userId: ownerId }] }, select: { id: true } });
      if (!responsible) throw new NotFoundException('Responsable no pertenece a la granja o no está activo');
    }
    return { title: dto.title?.trim(), description: dto.description, priority: dto.priority, expirationDate: dto.expirationDate === null ? null : dto.expirationDate ? new Date(dto.expirationDate) : undefined, responsibleId };
  }

  private async validateAnimalDates(ownerId: string, animalIds: string[], date: string) {
    const animals = await this.prisma.animal.findMany({
      where: { id: { in: animalIds }, userId: ownerId },
      select: { birthDate: true, registerDate: true },
    });
    for (const animal of animals) validateRecordDate(date, animal.birthDate ?? animal.registerDate);
  }

  private async validateReproductiveDate(ownerId: string, breedingId: string, date: string) {
    const breeding = await this.prisma.breeding.findFirst({ where: { id: breedingId, userId: ownerId }, select: { date: true } });
    if (!breeding) throw new NotFoundException('Servicio reproductivo no encontrado');
    validateRecordDate(date, breeding.date);
  }

  async listBreedings(userId: string) {
    const ownerId = await this.ownerId(userId);
    return this.prisma.breeding.findMany({
      where: {
        userId: ownerId,
        pregnancyState: {
          in: [BreedingState.SERVICE_RECORDED, BreedingState.PREGNANT, BreedingState.NOT_PREGNANT],
        },
      },
      include: {
        Mother: { select: { id: true, tag: true, name: true } },
        Father: { select: { id: true, tag: true, name: true } },
      },
      orderBy: { date: 'desc' },
    });
  }

  async createCalving(userId: string, dto: CreateCalvingDto) {
    validateRecordDate(dto.date);
    const ownerId = await this.ownerId(userId);
    const fields = await this.activityFields(userId, ownerId, dto);
    if (!fields.clientId) {
      await this.getAssignedActivity(userId, dto.breedingId, ActivityCategory.INSEMINATION);
    }
    const date = new Date(dto.date);
    await this.validateReproductiveDate(ownerId, dto.breedingId, dto.date);
    return this.prisma.$transaction(async (tx) => {
      const breeding = await tx.breeding.findFirst({
        where: { id: dto.breedingId, userId: ownerId },
        include: { Mother: { select: { id: true, tag: true } } },
      });
      if (!breeding) throw new NotFoundException('Servicio reproductivo no encontrado');
      if (breeding.pregnancyState !== BreedingState.PREGNANT) {
        throw new BadRequestException('Solo una preñez confirmada puede registrar un parto');
      }
      if (dto.corralId) {
        const corral = await tx.corral.findFirst({ where: { id: dto.corralId, userId: ownerId } });
        if (!corral) throw new NotFoundException('Corral no encontrado');
        const occupied = await tx.animal.count({ where: { userId: ownerId, currentCorralId: corral.id } });
        if (occupied + dto.calves.length > corral.capacity) {
          throw new ConflictException('El corral seleccionado no tiene capacidad suficiente para los terneros');
        }
      }
      const tags = dto.calves.map((calf) => calf.tag.trim());
      if (new Set(tags.map((tag) => tag.toLocaleUpperCase())).size !== tags.length) {
        throw new ConflictException('Las identificaciones de los terneros deben ser únicas');
      }
      const existing = await tx.animal.findMany({ where: { tag: { in: tags } }, select: { tag: true } });
      if (existing.length) {
        throw new ConflictException(`Ya existe un animal con la identificación ${existing[0].tag}`);
      }

      const activity = await this.createOrClaimActivity(
        tx,
        userId,
        ownerId,
        fields,
        ActivityCategory.CALVING,
        {
          animalId: breeding.motherId,
          corralId: dto.corralId,
        },
      );
      const calving = await tx.calving.create({
        data: {
          id: activity.id,
          date,
          observation: dto.observation?.trim() || null,
          status: ActivityStatus.COMPLETED,
          userId: ownerId,
          breedingId: breeding.id,
        },
      });
      await tx.animal.createMany({
        data: dto.calves.map((calf) => ({
          tag: calf.tag.trim(),
          name: calf.name?.trim() || null,
          gender: calf.gender,
          category: calf.category ?? (calf.gender === 'MALE' ? AnimalCategory.TERNERO : AnimalCategory.TERNERA),
          breed: calf.breed,
          color: calf.color,
          observation: calf.observation?.trim() || null,
          status: 'ACTIVE' as const,
          birthDate: date,
          userId: ownerId,
          currentCorralId: dto.corralId,
          calvingId: calving.id,
        })),
      });
      await tx.breeding.update({ where: { id: breeding.id }, data: { pregnancyState: BreedingState.CALVED } });
      return tx.calving.findUnique({
        where: { id: calving.id },
        include: { Animals: true, Breeding: { include: { Mother: true } } },
      });
    });
  }

  async updateCalving(userId: string, id: string, dto: UpdateCalvingDto) {
    validateRecordDate(dto.date);
    const { ownerId } = await this.getAssignedActivity(userId, id, ActivityCategory.CALVING);
    const record = await this.prisma.calving.findFirst({ where: { id, userId: ownerId }, select: { breedingId: true } });
    if (!record) throw new NotFoundException('Parto no encontrado');
    await this.validateReproductiveDate(ownerId, record.breedingId, dto.date);
    const date = new Date(dto.date);
    if (dto.calves?.length) {
      const tags = dto.calves.map((calf) => calf.tag.trim());
      if (new Set(tags.map((tag) => tag.toLocaleUpperCase())).size !== tags.length) {
        throw new ConflictException('Las identificaciones de los terneros deben ser únicas');
      }
      const other = await this.prisma.animal.findMany({
        where: {
          userId: ownerId,
          tag: { in: tags },
          NOT: { calvingId: id },
        },
        select: { tag: true },
      });
      if (other.length) {
        throw new ConflictException(`Ya existe un animal con la identificación ${other[0].tag}`);
      }
    }
    return this.prisma.$transaction(async (tx) => {
      const calving = await tx.calving.update({
        where: { id },
        data: { date, observation: dto.observation?.trim() || null },
      });
      if (dto.calves?.length) {
        const keepIds = dto.calves
          .map((calf) => calf.id)
          .filter((calfId): calfId is string => Boolean(calfId));
        await tx.animal.deleteMany({
          where: {
            calvingId: id,
            userId: ownerId,
            ...(keepIds.length ? { id: { notIn: keepIds } } : {}),
          },
        });
        for (const calf of dto.calves) {
          const tag = calf.tag.trim();
          const name = calf.name?.trim() || null;
          const category =
            calf.gender === 'MALE' ? AnimalCategory.TERNERO : AnimalCategory.TERNERA;
          if (calf.id) {
            const owned = await tx.animal.findFirst({
              where: { id: calf.id, calvingId: id, userId: ownerId },
              select: { id: true },
            });
            if (owned) {
              await tx.animal.update({
                where: { id: calf.id },
                data: {
                  tag,
                  name,
                  gender: calf.gender,
                  category,
                  birthDate: date,
                },
              });
              continue;
            }
          }
          await tx.animal.create({
            data: {
              ...(calf.id ? { id: calf.id } : {}),
              tag,
              name,
              gender: calf.gender,
              category,
              birthDate: date,
              status: 'ACTIVE',
              userId: ownerId,
              calvingId: id,
            },
          });
        }
      } else {
        await tx.animal.updateMany({
          where: { calvingId: id, userId: ownerId },
          data: { birthDate: date },
        });
      }
      return tx.calving.findUnique({
        where: { id: calving.id },
        include: { Animals: true, Breeding: { include: { Mother: true } } },
      });
    });
  }

  async createPregnancyCheck(userId: string, dto: CreatePregnancyCheckDto) {
    validateRecordDate(dto.date);
    const ownerId = await this.ownerId(userId);
    const fields = await this.activityFields(userId, ownerId, dto);
    if (!fields.clientId) {
      await this.getAssignedActivity(userId, dto.breedingId, ActivityCategory.INSEMINATION);
    }
    await this.validateReproductiveDate(ownerId, dto.breedingId, dto.date);
    return this.prisma.$transaction(async (tx) => {
      const breeding = await tx.breeding.findFirst({
        where: {
          id: dto.breedingId,
          userId: ownerId,
          pregnancyState: {
            in: [BreedingState.SERVICE_RECORDED, BreedingState.PREGNANT, BreedingState.NOT_PREGNANT],
          },
        },
        include: { Mother: { select: { id: true, tag: true } } },
      });
      if (!breeding) throw new NotFoundException('No hay un servicio activo disponible para este diagnóstico');
      const activity = await this.createOrClaimActivity(
        tx,
        userId,
        ownerId,
        fields,
        ActivityCategory.PREGNANCY_CHECK,
        { animalId: breeding.motherId },
      );
      const check = await tx.pregnancyCheck.create({
        data: {
          id: activity.id,
          method: dto.method,
          diagnosis: dto.diagnosis,
          observation: dto.observation?.trim() || null,
          date: new Date(dto.date),
          userId: ownerId,
          breedingId: breeding.id,
        },
      });
      await tx.breeding.update({
        where: { id: breeding.id },
        data: { pregnancyState: dto.diagnosis === 'PREGNANT' ? BreedingState.PREGNANT : BreedingState.NOT_PREGNANT },
      });
      return check;
    });
  }

  async updatePregnancyCheck(userId: string, id: string, dto: UpdatePregnancyCheckDto) {
    validateRecordDate(dto.date);
    const { ownerId } = await this.getAssignedActivity(userId, id, ActivityCategory.PREGNANCY_CHECK);
    const check = await this.prisma.pregnancyCheck.findFirst({ where: { id, userId: ownerId } });
    if (!check) throw new NotFoundException('Detección de preñez no encontrada');
    await this.validateReproductiveDate(ownerId, check.breedingId, dto.date);
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.pregnancyCheck.update({
        where: { id },
        data: { date: new Date(dto.date), method: dto.method, diagnosis: dto.diagnosis, observation: dto.observation?.trim() || null },
      });
      await tx.breeding.update({
        where: { id: check.breedingId },
        data: { pregnancyState: dto.diagnosis === 'PREGNANT' ? BreedingState.PREGNANT : BreedingState.NOT_PREGNANT },
      });
      return updated;
    });
  }

  async createPregnancyLoss(userId: string, dto: CreatePregnancyLossDto) {
    validateRecordDate(dto.date);
    const ownerId = await this.ownerId(userId);
    const fields = await this.activityFields(userId, ownerId, dto);
    if (!fields.clientId) {
      await this.getAssignedActivity(userId, dto.breedingId, ActivityCategory.INSEMINATION);
    }
    await this.validateReproductiveDate(ownerId, dto.breedingId, dto.date);
    return this.prisma.$transaction(async (tx) => {
      const breeding = await tx.breeding.findFirst({
        where: { id: dto.breedingId, userId: ownerId, pregnancyState: BreedingState.PREGNANT },
        include: { Mother: { select: { id: true, tag: true } } },
      });
      if (!breeding) throw new BadRequestException('Solo se puede registrar la pérdida de una preñez confirmada');
      const activity = await this.createOrClaimActivity(
        tx,
        userId,
        ownerId,
        fields,
        ActivityCategory.PREGNANCY_LOSS,
        { animalId: breeding.motherId },
      );
      const loss = await tx.pregnancyLoss.create({
        data: {
          type: dto.type,
          date: new Date(dto.date),
          probableCause: dto.probableCause?.trim() || null,
          observation: dto.observation?.trim() || null,
          status: ActivityStatus.COMPLETED,
          userId: ownerId,
          breedingId: breeding.id,
          activityId: activity.id,
        },
      });
      await tx.breeding.update({ where: { id: breeding.id }, data: { pregnancyState: BreedingState.LOSS } });
      return loss;
    });
  }

  async updatePregnancyLoss(userId: string, id: string, dto: UpdatePregnancyLossDto) {
    validateRecordDate(dto.date);
    const ownerId = await this.ownerId(userId);
    const actor = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    const loss = await this.prisma.pregnancyLoss.findFirst({
      where: { activityId: id, userId: ownerId },
    });
    if (!loss) throw new NotFoundException('Pérdida de preñez no encontrada');
    const activity = await this.prisma.activity.findFirst({
      where: {
        id,
        category: { in: [ActivityCategory.PREGNANCY_LOSS, ActivityCategory.PREGNANCY_CHECK] },
        ...this.farmActivityScope(ownerId),
      },
      select: { responsibleId: true },
    });
    if (!activity) throw new NotFoundException('Actividad especializada no encontrada');
    if (actor?.role !== 'OWNER' && activity.responsibleId !== userId) {
      throw new ForbiddenException('Solo puedes modificar actividades asignadas a ti');
    }
    await this.validateReproductiveDate(ownerId, loss.breedingId, dto.date);
    return this.prisma.pregnancyLoss.update({
      where: { id: loss.id },
      data: { date: new Date(dto.date), type: dto.type, probableCause: dto.probableCause?.trim() || null, observation: dto.observation?.trim() || null },
    });
  }

  async listAnimals(userId: string, query: ListAnimalQueryDto) {
    const ownerId = await this.ownerId(userId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 100;
    const where = {
      userId: ownerId,
      status: query.status ?? 'ACTIVE',
      ...(query.category ? { category: query.category } : {}),
      ...(query.breed ? { breed: query.breed } : {}),
      ...(query.search ? {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' as const } },
          { tag: { contains: query.search, mode: 'insensitive' as const } },
        ],
      } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.animal.findMany({
        where,
        orderBy: { tag: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.animal.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async listVaccines(userId: string) {
    const ownerId = await this.ownerId(userId);
    const owner = await this.prisma.user.findUnique({
      where: { id: ownerId },
      select: { appliedVaccines: true },
    });
    const configuredTypes = owner?.appliedVaccines.length
      ? owner.appliedVaccines
      : Object.values(VaccineType);

    await this.prisma.vaccine.createMany({
      data: configuredTypes.map((type) => ({
        userId: ownerId,
        name: VACCINE_NAMES[type],
        type,
        dose: '1 dosis',
        administrationRoute: 'Intramuscular',
      })),
      skipDuplicates: true,
    });

    return this.prisma.vaccine.findMany({
      where: { userId: ownerId, status: Status.ACTIVE },
      orderBy: { name: 'asc' },
    });
  }

  async createVaccine(userId: string, dto: CreateVaccineDto) {
    const ownerId = await this.ownerId(userId);
    const name = dto.name.trim();
    if (!name) throw new BadRequestException('El nombre de la vacuna es obligatorio');

    try {
      return await this.prisma.vaccine.create({
        data: {
          ...(dto.id ? { id: dto.id } : {}),
          userId: ownerId,
          name,
          lot: dto.lot?.trim() || undefined,
          dose: dto.dose?.trim() || undefined,
          administrationRoute: dto.administrationRoute?.trim() || undefined,
          description: dto.description?.trim() || undefined,
        },
      });
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Ya existe una vacuna con ese nombre');
      }
      throw error;
    }
  }

  async createVaccination(userId: string, dto: CreateVaccinationDto) {
    validateRecordDate(dto.date);
    const ownerId = await this.ownerId(userId);
    const fields = await this.activityFields(userId, ownerId, dto);
    const records =
      dto.records?.length
        ? dto.records
        : (dto.animalIds ?? []).map((animalId) => ({
            animalId,
            doseAmount: dto.doseAmount,
          }));
    if (!records.length) {
      throw new BadRequestException('Debes indicar al menos un animal a vacunar');
    }
    const animalIds = [...new Set(records.map((record) => record.animalId))];
    const doseByAnimal = new Map(
      records.map((record) => [record.animalId, record.doseAmount] as const),
    );
    const [animals, vaccine] = await Promise.all([
      this.prisma.animal.findMany({
        where: { id: { in: animalIds }, userId: ownerId, status: 'ACTIVE' },
        select: { id: true },
      }),
      this.prisma.vaccine.findFirst({
        where: { id: dto.vaccineId, userId: ownerId, status: Status.ACTIVE },
      }),
    ]);
    if (animals.length !== animalIds.length) {
      throw new NotFoundException('Uno o más animales no pertenecen a la granja o no están activos');
    }
    if (!vaccine) throw new NotFoundException('La vacuna seleccionada no está disponible');

    await this.validateAnimalDates(ownerId, animalIds, dto.date);
    const date = new Date(dto.date);
    const batchId = randomUUID();
    const entries = await this.prisma.$transaction(async (tx) => {
      const created = [];
      for (const [index, animal] of animals.entries()) {
        const activity = await this.createOrClaimActivity(
          tx,
          userId,
          ownerId,
          fields,
          ActivityCategory.VACCINATION,
          { animalId: animal.id },
          { useClientId: index === 0 },
        );
        const vaccination = await tx.vaccination.create({
          data: {
            id: activity.id,
            observation: dto.observation?.trim() || null,
            date,
            status: ActivityStatus.COMPLETED,
            userId: ownerId,
            animalId: animal.id,
            batchId,
            VaccinationDetail: {
              create: {
                vaccineId: vaccine.id,
                doseAmount: doseByAnimal.get(animal.id) ?? null,
              },
            },
          },
          include: {
            Animal: { select: { id: true, tag: true, name: true } },
            VaccinationDetail: { include: { Vaccine: true } },
          },
        });
        created.push(vaccination);
      }
      return created;
    });

    return { successCount: entries.length, entries };
  }

  async getVaccinationBatch(userId: string, id: string) {
    const { ownerId } = await this.getAssignedActivity(userId, id, ActivityCategory.VACCINATION);
    const current = await this.prisma.vaccination.findFirst({
      where: { id, userId: ownerId },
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
    });
    if (!current) throw new NotFoundException('Registro de vacunación no encontrado');

    const siblings = current.batchId
      ? await this.prisma.vaccination.findMany({
          where: { userId: ownerId, batchId: current.batchId },
          include: { Animal: { select: { id: true, tag: true, name: true } } },
          orderBy: { registerDate: 'asc' },
        })
      : [current];

    const detail = current.VaccinationDetail[0];
    return {
      id: current.id,
      batchId: current.batchId,
      date: current.date,
      observation: current.observation,
      vaccineId: detail?.Vaccine.id ?? null,
      doseAmount: detail?.doseAmount ?? null,
      administrationRoute: detail?.Vaccine.administrationRoute ?? null,
      animals: siblings.map((item) => ({
        activityId: item.id,
        animalId: item.Animal.id,
        tag: item.Animal.tag,
        name: item.Animal.name,
      })),
    };
  }

  async updateVaccination(userId: string, id: string, dto: UpdateVaccinationDto) {
    validateRecordDate(dto.date);
    const { ownerId } = await this.getAssignedActivity(userId, id, ActivityCategory.VACCINATION);
    const fields = await this.updatedActivityFields(userId, ownerId, id, dto);
    const animalIds = [...new Set(dto.animalIds)];
    if (!animalIds.length) {
      throw new BadRequestException('Debes incluir al menos un animal');
    }

    const [current, vaccine, animals] = await Promise.all([
      this.prisma.vaccination.findFirst({
        where: { id, userId: ownerId },
        select: { id: true, animalId: true, batchId: true },
      }),
      this.prisma.vaccine.findFirst({
        where: { id: dto.vaccineId, userId: ownerId, status: Status.ACTIVE },
        select: { id: true },
      }),
      this.prisma.animal.findMany({
        where: { id: { in: animalIds }, userId: ownerId, status: 'ACTIVE' },
        select: { id: true },
      }),
    ]);
    if (!current) throw new NotFoundException('Registro de vacunación no encontrado');
    if (!vaccine) throw new NotFoundException('La vacuna seleccionada no está disponible');
    if (animals.length !== animalIds.length) {
      throw new NotFoundException('Uno o más animales no pertenecen a la granja o no están activos');
    }
    await this.validateAnimalDates(ownerId, animalIds, dto.date);

    const date = new Date(dto.date);
    const observation = dto.observation?.trim() || null;

    return this.prisma.$transaction(async (tx) => {
      if (dto.administrationRoute !== undefined) {
        await tx.vaccine.update({
          where: { id: vaccine.id },
          data: { administrationRoute: dto.administrationRoute.trim() || null },
        });
      }

      const batchId = current.batchId ?? randomUUID();
      const siblings = current.batchId
        ? await tx.vaccination.findMany({
            where: { userId: ownerId, batchId: current.batchId },
            select: { id: true, animalId: true },
          })
        : [{ id: current.id, animalId: current.animalId }];

      const preferredAnimalId = animalIds.includes(current.animalId)
        ? current.animalId
        : animalIds[0];
      const keptIds = new Set<string>([id]);

      const parentActivity = await tx.activity.findUniqueOrThrow({
        where: { id },
        select: {
          title: true,
          description: true,
          priority: true,
          expirationDate: true,
          responsibleId: true,
        },
      });

      await tx.activity.update({
        where: { id },
        data: { ...fields, animalId: preferredAnimalId },
      });
      await tx.vaccination.update({
        where: { id },
        data: {
          date,
          observation,
          animalId: preferredAnimalId,
          batchId,
        },
      });
      await tx.vaccinationDetail.deleteMany({ where: { vaccinationId: id } });
      await tx.vaccinationDetail.create({
        data: {
          vaccinationId: id,
          vaccineId: vaccine.id,
          doseAmount: dto.doseAmount,
        },
      });

      for (const animalId of animalIds) {
        if (animalId === preferredAnimalId) continue;
        const existing = siblings.find(
          (sibling) => sibling.animalId === animalId && sibling.id !== id,
        );
        if (existing) {
          keptIds.add(existing.id);
          await tx.activity.update({
            where: { id: existing.id },
            data: { animalId },
          });
          await tx.vaccination.update({
            where: { id: existing.id },
            data: { date, observation, animalId, batchId },
          });
          await tx.vaccinationDetail.deleteMany({
            where: { vaccinationId: existing.id },
          });
          await tx.vaccinationDetail.create({
            data: {
              vaccinationId: existing.id,
              vaccineId: vaccine.id,
              doseAmount: dto.doseAmount,
            },
          });
          continue;
        }

        const created = await tx.activity.create({
          data: {
            title: parentActivity.title,
            description: parentActivity.description,
            priority: parentActivity.priority,
            expirationDate: parentActivity.expirationDate,
            responsibleId: parentActivity.responsibleId,
            category: ActivityCategory.VACCINATION,
            status: ActivityStatus.COMPLETED,
            userId,
            animalId,
          },
        });
        keptIds.add(created.id);
        await tx.vaccination.create({
          data: {
            id: created.id,
            observation,
            date,
            status: ActivityStatus.COMPLETED,
            userId: ownerId,
            animalId,
            batchId,
            VaccinationDetail: {
              create: {
                vaccineId: vaccine.id,
                doseAmount: dto.doseAmount,
              },
            },
          },
        });
      }

      for (const sibling of siblings) {
        if (!keptIds.has(sibling.id)) {
          await tx.activity.delete({ where: { id: sibling.id } });
        }
      }

      return tx.vaccination.findUnique({
        where: { id },
        include: {
          Animal: { select: { id: true, tag: true, name: true } },
          VaccinationDetail: { include: { Vaccine: true } },
        },
      });
    });
  }

  async createArtificialInsemination(
    userId: string,
    dto: CreateArtificialInseminationDto,
  ) {
    validateRecordDate(dto.date, farmToday());
    const ownerId = await this.ownerId(userId);
    const fields = await this.activityFields(userId, ownerId, dto);
    const [father, mothers] = await Promise.all([
      this.prisma.animal.findFirst({
        where: {
          id: dto.fatherId,
          userId: ownerId,
          status: 'ACTIVE',
          gender: 'MALE',
        },
        select: { id: true, tag: true },
      }),
      this.prisma.animal.findMany({
        where: {
          id: { in: dto.motherIds },
          userId: ownerId,
          status: 'ACTIVE',
          gender: 'FEMALE',
        },
        select: { id: true, tag: true },
      }),
    ]);
    if (!father) {
      throw new NotFoundException('El toro no pertenece a la granja o no está activo');
    }
    if (mothers.length !== dto.motherIds.length) {
      throw new NotFoundException('Una o más vacas no pertenecen a la granja o no están activas');
    }

    await this.validateAnimalDates(ownerId, [dto.fatherId, ...dto.motherIds], dto.date);
    const date = new Date(dto.date);
    const dueDate = new Date(date);
    dueDate.setUTCDate(dueDate.getUTCDate() + 283);
    const breedingType = dto.type ?? BreedingType.ARTIFICIAL_INSEMINATION;
    const batchId = randomUUID();

    const entries = await this.prisma.$transaction(async (tx) => {
      const created = [];
      for (const [index, mother] of mothers.entries()) {
        const activity = await this.createOrClaimActivity(
          tx,
          userId,
          ownerId,
          fields,
          ActivityCategory.INSEMINATION,
          { animalId: mother.id },
          { useClientId: index === 0 },
        );
        const breeding = await tx.breeding.create({
          data: {
            id: activity.id,
            type: breedingType,
            date,
            dueDate,
            status: ActivityStatus.COMPLETED,
            userId: ownerId,
            fatherId: father.id,
            motherId: mother.id,
            batchId,
          },
          include: {
            Father: { select: { id: true, tag: true, name: true } },
            Mother: { select: { id: true, tag: true, name: true } },
          },
        });
        created.push(breeding);
      }
      return created;
    });

    return { successCount: entries.length, entries };
  }

  async getBreedingBatch(userId: string, id: string) {
    const { ownerId } = await this.getAssignedActivity(userId, id, ActivityCategory.INSEMINATION);
    const current = await this.prisma.breeding.findFirst({
      where: { id, userId: ownerId },
      include: {
        Father: { select: { id: true, tag: true, name: true } },
        Mother: { select: { id: true, tag: true, name: true } },
      },
    });
    if (!current) throw new NotFoundException('Inseminación no encontrada');

    const siblings = current.batchId
      ? await this.prisma.breeding.findMany({
          where: { userId: ownerId, batchId: current.batchId },
          include: { Mother: { select: { id: true, tag: true, name: true } } },
          orderBy: { registerDate: 'asc' },
        })
      : [current];

    return {
      id: current.id,
      batchId: current.batchId,
      date: current.date,
      type: current.type,
      fatherId: current.fatherId,
      mothers: siblings.map((item) => ({
        activityId: item.id,
        animalId: item.Mother.id,
        tag: item.Mother.tag,
        name: item.Mother.name,
      })),
    };
  }

  async updateArtificialInsemination(userId: string, id: string, dto: UpdateBreedingDto) {
    validateRecordDate(dto.date, farmToday());
    const { ownerId } = await this.getAssignedActivity(userId, id, ActivityCategory.INSEMINATION);
    const fields = await this.updatedActivityFields(userId, ownerId, id, dto);
    const motherIds = [...new Set(dto.motherIds)];
    if (!motherIds.length) {
      throw new BadRequestException('Debes incluir al menos una vaca');
    }

    const [current, father, mothers] = await Promise.all([
      this.prisma.breeding.findFirst({
        where: { id, userId: ownerId },
        select: { id: true, motherId: true, batchId: true },
      }),
      this.prisma.animal.findFirst({
        where: { id: dto.fatherId, userId: ownerId, status: 'ACTIVE', gender: 'MALE' },
        select: { id: true },
      }),
      this.prisma.animal.findMany({
        where: { id: { in: motherIds }, userId: ownerId, status: 'ACTIVE', gender: 'FEMALE' },
        select: { id: true },
      }),
    ]);
    if (!current) throw new NotFoundException('Inseminación no encontrada');
    if (!father) throw new NotFoundException('El toro no pertenece a la granja o no está activo');
    if (mothers.length !== motherIds.length) {
      throw new NotFoundException('Una o más vacas no pertenecen a la granja o no están activas');
    }
    await this.validateAnimalDates(ownerId, [dto.fatherId, ...motherIds], dto.date);

    const date = new Date(dto.date);
    const dueDate = new Date(date);
    dueDate.setUTCDate(dueDate.getUTCDate() + 283);
    const breedingType = dto.type ?? BreedingType.ARTIFICIAL_INSEMINATION;

    const assertServiceDateAllowed = (followUps: { date: Date }[]) => {
      if (
        followUps.some(
          (record) => record.date.toISOString().slice(0, 10) < dto.date.slice(0, 10),
        )
      ) {
        throw new BadRequestException(
          'El servicio no puede ser posterior a sus partos, chequeos o pérdidas registrados',
        );
      }
    };

    return this.prisma.$transaction(async (tx) => {
      const batchId = current.batchId ?? randomUUID();
      const siblings = current.batchId
        ? await tx.breeding.findMany({
            where: { userId: ownerId, batchId: current.batchId },
            select: {
              id: true,
              motherId: true,
              Calvings: { select: { date: true } },
              PregnancyChecks: { select: { date: true } },
              PregnancyLosses: { select: { date: true } },
            },
          })
        : await tx.breeding.findMany({
            where: { id, userId: ownerId },
            select: {
              id: true,
              motherId: true,
              Calvings: { select: { date: true } },
              PregnancyChecks: { select: { date: true } },
              PregnancyLosses: { select: { date: true } },
            },
          });

      const preferredMotherId = motherIds.includes(current.motherId)
        ? current.motherId
        : motherIds[0];
      const keptIds = new Set<string>([id]);

      const parentActivity = await tx.activity.findUniqueOrThrow({
        where: { id },
        select: {
          title: true,
          description: true,
          priority: true,
          expirationDate: true,
          responsibleId: true,
        },
      });

      const primary = siblings.find((sibling) => sibling.id === id) ?? siblings[0];
      assertServiceDateAllowed([
        ...primary.Calvings,
        ...primary.PregnancyChecks,
        ...primary.PregnancyLosses,
      ]);

      await tx.activity.update({
        where: { id },
        data: { ...fields, animalId: preferredMotherId },
      });
      await tx.breeding.update({
        where: { id },
        data: {
          fatherId: father.id,
          motherId: preferredMotherId,
          date,
          dueDate,
          type: breedingType,
          batchId,
        },
      });

      for (const motherId of motherIds) {
        if (motherId === preferredMotherId) continue;
        const existing = siblings.find(
          (sibling) => sibling.motherId === motherId && sibling.id !== id,
        );
        if (existing) {
          keptIds.add(existing.id);
          assertServiceDateAllowed([
            ...existing.Calvings,
            ...existing.PregnancyChecks,
            ...existing.PregnancyLosses,
          ]);
          await tx.activity.update({
            where: { id: existing.id },
            data: { animalId: motherId },
          });
          await tx.breeding.update({
            where: { id: existing.id },
            data: {
              fatherId: father.id,
              motherId,
              date,
              dueDate,
              type: breedingType,
              batchId,
            },
          });
          continue;
        }

        const created = await tx.activity.create({
          data: {
            title: parentActivity.title,
            description: parentActivity.description,
            priority: parentActivity.priority,
            expirationDate: parentActivity.expirationDate,
            responsibleId: parentActivity.responsibleId,
            category: ActivityCategory.INSEMINATION,
            status: ActivityStatus.COMPLETED,
            userId,
            animalId: motherId,
          },
        });
        keptIds.add(created.id);
        await tx.breeding.create({
          data: {
            id: created.id,
            type: breedingType,
            date,
            dueDate,
            status: ActivityStatus.COMPLETED,
            userId: ownerId,
            fatherId: father.id,
            motherId,
            batchId,
          },
        });
      }

      for (const sibling of siblings) {
        if (keptIds.has(sibling.id)) continue;
        const hasFollowUp =
          sibling.Calvings.length > 0 ||
          sibling.PregnancyChecks.length > 0 ||
          sibling.PregnancyLosses.length > 0;
        if (hasFollowUp) {
          throw new BadRequestException(
            'No se puede quitar una vaca que ya tiene parto, detección o pérdida registrada',
          );
        }
        await tx.activity.delete({ where: { id: sibling.id } });
      }

      return tx.breeding.findUnique({
        where: { id },
        include: {
          Father: { select: { id: true, tag: true, name: true } },
          Mother: { select: { id: true, tag: true, name: true } },
        },
      });
    });
  }

  async createWeighting(userId: string, dto: CreateWeightingDto) {
    validateRecordDate(dto.date);
    const ownerId = await this.ownerId(userId);
    const fields = await this.activityFields(userId, ownerId, dto);
    const animalIds = dto.records.map((record) => record.animalId);
    const animals = await this.prisma.animal.findMany({
      where: { id: { in: animalIds }, userId: ownerId, status: 'ACTIVE' },
      select: { id: true },
    });
    if (animals.length !== animalIds.length) {
      throw new NotFoundException('Uno o más animales no pertenecen a la granja o no están activos');
    }

    await this.validateAnimalDates(ownerId, animalIds, dto.date);
    const date = new Date(dto.date);
    return this.prisma.$transaction(async (tx) => {
      const activity = await this.createOrClaimActivity(
        tx,
        userId,
        ownerId,
        fields,
        ActivityCategory.WEIGHING,
        {},
      );
      const weighting = await tx.weighting.create({
        data: {
          id: activity.id,
          date,
          observation: dto.observation?.trim() || null,
          status: ActivityStatus.COMPLETED,
          userId: ownerId,
          details: {
            create: dto.records.map((record) => ({
              animalId: record.animalId,
              weight: record.weight,
              date,
            })),
          },
        },
        include: {
          details: { include: { Animal: { select: { id: true, tag: true, name: true } } } },
        },
      });
      return { activityId: activity.id, successCount: weighting.details.length, weighting };
    });
  }

  async updateWeighting(userId: string, id: string, dto: UpdateWeightingDto) {
    validateRecordDate(dto.date);
    const { ownerId } = await this.getAssignedActivity(userId, id, ActivityCategory.WEIGHING);
    const fields = await this.updatedActivityFields(userId, ownerId, id, dto);
    const [weighting, animals] = await Promise.all([
      this.prisma.weighting.findFirst({ where: { id, userId: ownerId }, select: { id: true } }),
      this.prisma.animal.findMany({ where: { id: { in: dto.records.map((record) => record.animalId) }, userId: ownerId }, select: { id: true } }),
    ]);
    if (!weighting) throw new NotFoundException('Pesaje no encontrado');
    if (animals.length !== dto.records.length) throw new NotFoundException('Uno o más animales no pertenecen a la granja');
    await this.validateAnimalDates(ownerId, dto.records.map((record) => record.animalId), dto.date);
    const date = new Date(dto.date);
    return this.prisma.$transaction(async (tx) => {
      await tx.activity.update({ where: { id }, data: fields });
      await tx.weighting.update({
        where: { id },
        data: {
          date,
          observation: dto.observation?.trim() || null,
          details: {
            deleteMany: {},
            create: dto.records.map((record) => ({ animalId: record.animalId, weight: record.weight, date })),
          },
        },
        include: { details: { include: { Animal: { select: { id: true, tag: true, name: true } } } } },
      });
      return tx.weighting.findUnique({
        where: { id },
        include: { details: { include: { Animal: { select: { id: true, tag: true, name: true } } } } },
      });
    });
  }

  async buildWeightingTemplate(): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Pesajes');
    sheet.columns = [
      { header: 'Identificación', key: 'tag', width: 22 },
      { header: 'Peso (kg)', key: 'weight', width: 16 },
      { header: 'Fecha (AAAA-MM-DD)', key: 'date', width: 24 },
      { header: 'Observaciones', key: 'observation', width: 36 },
    ];
    sheet.getRow(1).font = { bold: true };
    const example = sheet.addRow({
      tag: 'EJ-001',
      weight: 320.5,
      date: new Date().toISOString().slice(0, 10),
      observation: 'Fila de ejemplo, elimínela antes de importar',
    });
    example.font = { italic: true, color: { argb: 'FF888888' } };
    const help = workbook.addWorksheet('Instrucciones');
    help.addRows([
      ['Columna', 'Requerida', 'Descripción'],
      ['Identificación', 'Sí', 'Caravana o tag registrado del animal'],
      ['Peso (kg)', 'Sí', 'Peso mayor a cero, expresado en kilogramos'],
      ['Fecha (AAAA-MM-DD)', 'No', 'Fecha del pesaje'],
      ['Observaciones', 'No', 'Nota asociada a este animal'],
    ]);
    help.getRow(1).font = { bold: true };
    return Buffer.from(await workbook.xlsx.writeBuffer());
  }

  async importWeightings(userId: string, file: Express.Multer.File, dto: ActivityFieldsDto): Promise<ImportReport> {
    if (!file?.buffer?.length) throw new BadRequestException('Seleccione un archivo para importar');
    const fileName = file.originalname.toLowerCase();
    const workbook = new ExcelJS.Workbook();
    if (fileName.endsWith('.csv')) {
      await workbook.csv.read(Readable.from(file.buffer));
    } else if (fileName.endsWith('.xlsx')) {
      await workbook.xlsx.load(
        Buffer.from(file.buffer) as unknown as Parameters<typeof workbook.xlsx.load>[0],
      );
    } else {
      throw new BadRequestException('Solo se aceptan archivos Excel (.xlsx) o CSV (.csv)');
    }

    const sheet = workbook.worksheets[0];
    if (!sheet || sheet.rowCount < 2) throw new BadRequestException('El archivo no contiene filas de pesajes');
    const headers = new Map<string, number>();
    sheet.getRow(1).eachCell((cell, column) => {
      headers.set(this.normalizeHeader(cell.text), column);
    });
    const tagColumn = this.findColumn(headers, ['identificacion', 'caravana', 'tag', 'id_tag', 'id']);
    const weightColumn = this.findColumn(headers, ['peso_kg', 'peso', 'weight']);
    const dateColumn = this.findColumn(headers, ['fecha', 'date']);
    const observationColumn = this.findColumn(headers, ['observaciones', 'observacion', 'notas', 'notes']);
    if (!tagColumn || !weightColumn) {
      throw new BadRequestException('La plantilla debe incluir las columnas Identificación y Peso (kg)');
    }

    const rows: WeightingImportRow[] = [];
    const report: ImportReport = { totalRows: 0, successCount: 0, errorCount: 0, errors: [] };
    for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber++) {
      const row = sheet.getRow(rowNumber);
      const tag = row.getCell(tagColumn).text.trim();
      const weightText = row.getCell(weightColumn).text.trim().replace(',', '.');
      const observation = observationColumn ? row.getCell(observationColumn).text.trim() : '';
      const dateValue = dateColumn ? row.getCell(dateColumn).value : null;
      if (!tag && !weightText && !observation && !dateValue) continue;
      report.totalRows++;
      const weight = Number(weightText);
      if (!tag) {
        this.pushImportError(report, rowNumber, 'La identificación del animal es obligatoria');
        continue;
      }
      if (!Number.isFinite(weight) || weight <= 0) {
        this.pushImportError(report, rowNumber, 'El peso debe ser un número mayor a cero');
        continue;
      }
      let date: Date | null;
      try {
        date = this.parseDate(dateValue);
        if (date) validateRecordDate(date.toISOString());
      } catch {
        this.pushImportError(report, rowNumber, 'La fecha debe ser válida y hasta el fin del año actual, con formato AAAA-MM-DD o DD/MM/AAAA');
        continue;
      }
      rows.push({ rowNumber, tag: tag.toLocaleUpperCase(), weight, date, observation: observation || null });
    }

    const seenTags = new Set<string>();
    const uniqueRows: WeightingImportRow[] = [];
    for (const row of rows) {
      if (seenTags.has(row.tag)) {
        this.pushImportError(report, row.rowNumber, 'La identificación aparece más de una vez en el archivo');
        continue;
      }
      seenTags.add(row.tag);
      uniqueRows.push(row);
    }

    const ownerId = await this.ownerId(userId);
    const fields = await this.activityFields(userId, ownerId, dto);
    const animals = await this.prisma.animal.findMany({
      where: { userId: ownerId, status: 'ACTIVE', tag: { in: uniqueRows.map((row) => row.tag) } },
      select: { id: true, tag: true, birthDate: true, registerDate: true },
    });
    const animalsByTag = new Map(animals.map((animal) => [animal.tag.toLocaleUpperCase(), animal]));
    const validRecords: { row: WeightingImportRow; animalId: string }[] = [];
    for (const row of uniqueRows) {
      const animal = animalsByTag.get(row.tag);
      if (!animal) {
        this.pushImportError(report, row.rowNumber, 'No existe un animal activo con esa identificación en la granja');
      } else {
        try {
          if (row.date) validateRecordDate(row.date.toISOString(), animal.birthDate ?? animal.registerDate);
          validRecords.push({ row, animalId: animal.id });
        } catch {
          this.pushImportError(report, row.rowNumber, 'La fecha es anterior al nacimiento del animal');
        }
      }
    }

    if (validRecords.length) {
      const now = new Date();
      await this.prisma.$transaction(async (tx) => {
        const activity = await tx.activity.create({
          data: this.activityCreateData(fields, {
            category: ActivityCategory.WEIGHING,
            status: ActivityStatus.COMPLETED,
            userId,
          }),
        });
        await tx.weighting.create({
          data: {
            id: activity.id,
            date: now,
            status: ActivityStatus.COMPLETED,
            userId: ownerId,
            details: {
              create: validRecords.map(({ row, animalId }) => ({
                animalId,
                weight: row.weight,
                date: row.date,
                observation: row.observation,
              })),
            },
          },
        });
      });
      report.successCount = validRecords.length;
    }

    report.errorCount = report.errors.length;
    return report;
  }

  private async ownerId(userId: string): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, userId: true, role: true },
    });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return user.role === 'OWNER' ? user.id : user.userId ?? user.id;
  }

  private async getAssignedActivity(userId: string, id: string, category: ActivityCategory) {
    const ownerId = await this.ownerId(userId);
    const actor = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    const activity = await this.prisma.activity.findFirst({
      where: { id, category, ...this.farmActivityScope(ownerId) },
      select: { id: true, responsibleId: true },
    });
    if (!activity) throw new NotFoundException('Actividad especializada no encontrada');
    if (actor?.role !== 'OWNER' && activity.responsibleId !== userId) {
      throw new ForbiddenException('Solo puedes modificar actividades asignadas a ti');
    }
    return { ownerId };
  }

  private findColumn(headers: Map<string, number>, aliases: string[]): number | undefined {
    for (const alias of aliases) {
      const column = headers.get(this.normalizeHeader(alias));
      if (column) return column;
    }
    return undefined;
  }

  private normalizeHeader(value: string): string {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[\s-]+/g, '_');
  }

  private parseDate(value: ExcelJS.CellValue | null): Date | null {
    if (value === null || value === undefined || value === '') return null;
    if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
    if (typeof value === 'number' && Number.isFinite(value)) {
      return new Date(Date.UTC(1899, 11, 30) + value * 24 * 60 * 60 * 1000);
    }
    const raw = String(value).trim();
    const localDate = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);
    const date = localDate
      ? new Date(Date.UTC(Number(localDate[3]), Number(localDate[2]) - 1, Number(localDate[1])))
      : new Date(raw);
    if (Number.isNaN(date.getTime())) throw new Error('Invalid date');
    if (localDate && (date.getUTCFullYear() !== Number(localDate[3]) || date.getUTCMonth() !== Number(localDate[2]) - 1 || date.getUTCDate() !== Number(localDate[1]))) throw new Error('Invalid date');
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw) && date.toISOString().slice(0, 10) !== raw) throw new Error('Invalid date');
    return date;
  }

  private pushImportError(report: ImportReport, row: number, reason: string) {
    report.errors.push({ row, reason });
  }
}
