import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/prisma/prisma.service';
import { PlanAccessService } from '../../billing/plan-access.service';
import type { FunctionDeclaration } from '@google/generative-ai';
import { SchemaType } from '@google/generative-ai';

type ToolArgs = Record<string, unknown>;

@Injectable()
export class ChatTools {
  constructor(
    private readonly prisma: PrismaService,
    private readonly planAccess: PlanAccessService,
  ) {}

  readonly declarations: FunctionDeclaration[] = [
    {
      name: 'getAnimalsByCorral',
      description: 'Lista animales activos de un corral por id o nombre.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          corralId: { type: SchemaType.STRING, description: 'UUID del corral' },
          corralName: { type: SchemaType.STRING, description: 'Nombre del corral' },
        },
      },
    },
    {
      name: 'getAnimalDetail',
      description: 'Detalle de un animal por id o caravana (tag).',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          animalId: { type: SchemaType.STRING },
          tag: { type: SchemaType.STRING },
        },
      },
    },
    {
      name: 'getVaccinationHistory',
      description: 'Historial de vacunaciones de un animal por id o tag.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          animalId: { type: SchemaType.STRING },
          tag: { type: SchemaType.STRING },
        },
      },
    },
    {
      name: 'getDeaths',
      description: 'Muertes registradas, opcionalmente filtradas por rango de fechas ISO.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          from: { type: SchemaType.STRING, description: 'Fecha desde YYYY-MM-DD' },
          to: { type: SchemaType.STRING, description: 'Fecha hasta YYYY-MM-DD' },
          limit: { type: SchemaType.NUMBER, description: 'MÃ¡ximo de resultados (default 20)' },
        },
      },
    },
    {
      name: 'getActivitiesByAnimal',
      description: 'Actividades asociadas a un animal por id o tag.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          animalId: { type: SchemaType.STRING },
          tag: { type: SchemaType.STRING },
        },
      },
    },
    {
      name: 'getPending',
      description: 'Actividades pendientes (PENDING) de la granja.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          limit: { type: SchemaType.NUMBER, description: 'MÃ¡ximo de resultados (default 20)' },
        },
      },
    },
    {
      name: 'getWeightHistory',
      description: 'Historial de pesajes de un animal por id o tag (consulta).',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          animalId: { type: SchemaType.STRING },
          tag: { type: SchemaType.STRING },
          limit: { type: SchemaType.NUMBER, description: 'MÃ¡ximo de resultados (default 20)' },
        },
      },
    },
    {
      name: 'getBreedings',
      description:
        'Servicios reproductivos / preÃ±eces de un animal (madre) por id o tag. Requiere plan con reproducciÃ³n.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          animalId: { type: SchemaType.STRING },
          tag: { type: SchemaType.STRING },
          limit: { type: SchemaType.NUMBER, description: 'MÃ¡ximo de resultados (default 20)' },
        },
      },
    },
    {
      name: 'getReports',
      description:
        'Lista metadatos de reportes/archivos subidos de la granja (tÃ­tulo, archivo, fecha). No lee el contenido del archivo.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          limit: { type: SchemaType.NUMBER, description: 'MÃ¡ximo de resultados (default 20)' },
          query: {
            type: SchemaType.STRING,
            description: 'Filtro opcional por tÃ­tulo o nombre de archivo',
          },
        },
      },
    },
  ];

  /** userId = requester (para features); ownerId = scope de datos de la finca. */
  async execute(
    userId: string,
    ownerId: string,
    name: string,
    args: ToolArgs,
  ): Promise<unknown> {
    switch (name) {
      case 'getAnimalsByCorral':
        return this.getAnimalsByCorral(ownerId, args);
      case 'getAnimalDetail':
        return this.getAnimalDetail(ownerId, args);
      case 'getVaccinationHistory':
        return this.getVaccinationHistory(ownerId, args);
      case 'getDeaths':
        return this.getDeaths(ownerId, args);
      case 'getActivitiesByAnimal':
        return this.getActivitiesByAnimal(ownerId, args);
      case 'getPending':
        return this.getPending(ownerId, args);
      case 'getWeightHistory':
        return this.getWeightHistory(ownerId, args);
      case 'getBreedings':
        return this.getBreedings(userId, ownerId, args);
      case 'getReports':
        return this.getReports(ownerId, args);
      default:
        return { error: `Herramienta desconocida: ${name}` };
    }
  }

  private farmAnimalWhere(ownerId: string) {
    return {
      OR: [{ userId: ownerId }, { User: { userId: ownerId } }],
    };
  }

  private farmUserWhere(ownerId: string) {
    return {
      OR: [{ userId: ownerId }, { User: { userId: ownerId } }],
    };
  }

  private async resolveCorral(ownerId: string, args: ToolArgs) {
    const corralId = typeof args.corralId === 'string' ? args.corralId : undefined;
    const corralName = typeof args.corralName === 'string' ? args.corralName.trim() : undefined;
    if (!corralId && !corralName) return null;

    return this.prisma.corral.findFirst({
      where: {
        userId: ownerId,
        status: 'ACTIVE',
        ...(corralId ? { id: corralId } : { name: { equals: corralName, mode: 'insensitive' } }),
      },
      select: { id: true, name: true, capacity: true, size: true },
    });
  }

  private async resolveAnimal(ownerId: string, args: ToolArgs) {
    const animalId = typeof args.animalId === 'string' ? args.animalId : undefined;
    const tag = typeof args.tag === 'string' ? args.tag.trim() : undefined;
    if (!animalId && !tag) return null;

    return this.prisma.animal.findFirst({
      where: {
        ...this.farmAnimalWhere(ownerId),
        ...(animalId ? { id: animalId } : { tag: { equals: tag, mode: 'insensitive' } }),
      },
      include: {
        Corral: { select: { id: true, name: true } },
        Death: true,
      },
    });
  }

  private async getAnimalsByCorral(ownerId: string, args: ToolArgs) {
    const corral = await this.resolveCorral(ownerId, args);
    if (!corral) return { error: 'Corral no encontrado. Indica corralId o corralName.' };

    const animals = await this.prisma.animal.findMany({
      where: {
        ...this.farmAnimalWhere(ownerId),
        currentCorralId: corral.id,
        status: 'ACTIVE',
      },
      select: {
        id: true,
        tag: true,
        name: true,
        gender: true,
        breed: true,
        category: true,
        status: true,
      },
      orderBy: { tag: 'asc' },
      take: 100,
    });

    return { corral, count: animals.length, animals };
  }

  private async getAnimalDetail(ownerId: string, args: ToolArgs) {
    const animal = await this.resolveAnimal(ownerId, args);
    if (!animal) return { error: 'Animal no encontrado. Indica animalId o tag.' };
    return animal;
  }

  private async getVaccinationHistory(ownerId: string, args: ToolArgs) {
    const animal = await this.resolveAnimal(ownerId, args);
    if (!animal) return { error: 'Animal no encontrado. Indica animalId o tag.' };

    const vaccinations = await this.prisma.vaccination.findMany({
      where: {
        animalId: animal.id,
        OR: [{ userId: ownerId }, { User: { userId: ownerId } }],
      },
      include: {
        VaccinationDetail: {
          include: {
            Vaccine: { select: { id: true, name: true, dose: true, administrationRoute: true } },
          },
        },
      },
      orderBy: { date: 'desc' },
      take: 50,
    });

    return {
      animal: { id: animal.id, tag: animal.tag, name: animal.name },
      count: vaccinations.length,
      vaccinations: vaccinations.map((v) => ({
        id: v.id,
        date: v.date,
        observation: v.observation,
        status: v.status,
        vaccines: v.VaccinationDetail.map((d) => d.Vaccine),
      })),
    };
  }

  private async getDeaths(ownerId: string, args: ToolArgs) {
    const from = typeof args.from === 'string' ? new Date(args.from) : undefined;
    const to = typeof args.to === 'string' ? new Date(args.to) : undefined;
    const limit = typeof args.limit === 'number' && args.limit > 0 ? Math.min(args.limit, 50) : 20;

    const deaths = await this.prisma.death.findMany({
      where: {
        OR: [{ userId: ownerId }, { User: { userId: ownerId } }],
        ...(from || to
          ? {
              date: {
                ...(from && !Number.isNaN(from.getTime()) ? { gte: from } : {}),
                ...(to && !Number.isNaN(to.getTime()) ? { lte: to } : {}),
              },
            }
          : {}),
      },
      include: {
        Animal: { select: { id: true, tag: true, name: true, breed: true } },
      },
      orderBy: { date: 'desc' },
      take: limit,
    });

    return { count: deaths.length, deaths };
  }

  private async getActivitiesByAnimal(ownerId: string, args: ToolArgs) {
    const animal = await this.resolveAnimal(ownerId, args);
    if (!animal) return { error: 'Animal no encontrado. Indica animalId o tag.' };

    const activities = await this.prisma.activity.findMany({
      where: {
        animalId: animal.id,
        OR: [{ userId: ownerId }, { User_Activity_userIdToUser: { userId: ownerId } }],
      },
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        category: true,
        priority: true,
        expirationDate: true,
        registerDate: true,
      },
      orderBy: { registerDate: 'desc' },
      take: 50,
    });

    return {
      animal: { id: animal.id, tag: animal.tag, name: animal.name },
      count: activities.length,
      activities,
    };
  }

  private async getPending(ownerId: string, args: ToolArgs) {
    const limit = typeof args.limit === 'number' && args.limit > 0 ? Math.min(args.limit, 50) : 20;

    const activities = await this.prisma.activity.findMany({
      where: {
        status: 'PENDING',
        OR: [{ userId: ownerId }, { User_Activity_userIdToUser: { userId: ownerId } }],
      },
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        category: true,
        priority: true,
        expirationDate: true,
        Animal: { select: { id: true, tag: true, name: true } },
        Corral: { select: { id: true, name: true } },
      },
      orderBy: [{ expirationDate: 'asc' }, { registerDate: 'desc' }],
      take: limit,
    });

    return { count: activities.length, activities };
  }

  private async getWeightHistory(ownerId: string, args: ToolArgs) {
    const animal = await this.resolveAnimal(ownerId, args);
    if (!animal) return { error: 'Animal no encontrado. Indica animalId o tag.' };
    const limit = typeof args.limit === 'number' && args.limit > 0 ? Math.min(args.limit, 50) : 20;

    const details = await this.prisma.weightingDetail.findMany({
      where: {
        animalId: animal.id,
        Weighting: this.farmUserWhere(ownerId),
      },
      select: {
        id: true,
        weight: true,
        date: true,
        observation: true,
        Weighting: { select: { id: true, date: true, observation: true, status: true } },
      },
      orderBy: [{ date: 'desc' }, { Weighting: { date: 'desc' } }],
      take: limit,
    });

    return {
      animal: { id: animal.id, tag: animal.tag, name: animal.name },
      count: details.length,
      weighings: details.map((d) => ({
        id: d.id,
        weightKg: d.weight,
        date: d.date ?? d.Weighting.date,
        observation: d.observation ?? d.Weighting.observation,
        sessionDate: d.Weighting.date,
        status: d.Weighting.status,
      })),
    };
  }

  private async getBreedings(userId: string, ownerId: string, args: ToolArgs) {
    try {
      await this.planAccess.assertFeature(userId, 'REPRODUCTION');
    } catch (error) {
      if (error instanceof ForbiddenException) {
        return { error: error.message, code: 'PLAN_FEATURE_REQUIRED', feature: 'REPRODUCTION' };
      }
      throw error;
    }

    const animal = await this.resolveAnimal(ownerId, args);
    if (!animal) return { error: 'Animal no encontrado. Indica animalId o tag (madre).' };
    const limit = typeof args.limit === 'number' && args.limit > 0 ? Math.min(args.limit, 50) : 20;

    const breedings = await this.prisma.breeding.findMany({
      where: {
        motherId: animal.id,
        ...this.farmUserWhere(ownerId),
      },
      select: {
        id: true,
        type: true,
        pregnancyState: true,
        date: true,
        dueDate: true,
        status: true,
        Father: { select: { id: true, tag: true, name: true } },
        Mother: { select: { id: true, tag: true, name: true } },
        Calvings: {
          select: { id: true, date: true, observation: true },
          take: 3,
          orderBy: { date: 'desc' },
        },
        PregnancyChecks: {
          select: { id: true, date: true, method: true, diagnosis: true },
          take: 3,
          orderBy: { date: 'desc' },
        },
        PregnancyLosses: {
          select: { id: true, date: true, type: true, probableCause: true },
          take: 3,
          orderBy: { date: 'desc' },
        },
      },
      orderBy: { date: 'desc' },
      take: limit,
    });

    return {
      animal: { id: animal.id, tag: animal.tag, name: animal.name },
      count: breedings.length,
      breedings,
    };
  }

  private async getReports(ownerId: string, args: ToolArgs) {
    const limit = typeof args.limit === 'number' && args.limit > 0 ? Math.min(args.limit, 50) : 20;
    const query = typeof args.query === 'string' ? args.query.trim() : '';

    const reports = await this.prisma.report.findMany({
      where: {
        ownerId,
        ...(query
          ? {
              OR: [
                { title: { contains: query, mode: 'insensitive' } },
                { fileName: { contains: query, mode: 'insensitive' } },
                { description: { contains: query, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        title: true,
        description: true,
        fileName: true,
        mimeType: true,
        fileSize: true,
        registerDate: true,
        UploadedBy: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { registerDate: 'desc' },
      take: limit,
    });

    return {
      count: reports.length,
      note: 'Solo metadatos; el contenido del archivo no estÃ¡ disponible vÃ­a chat.',
      reports,
    };
  }
}
