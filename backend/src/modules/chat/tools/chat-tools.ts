import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/prisma/prisma.service';
import type { FunctionDeclaration } from '@google/generative-ai';
import { SchemaType } from '@google/generative-ai';

type ToolArgs = Record<string, unknown>;

@Injectable()
export class ChatTools {
  constructor(private readonly prisma: PrismaService) {}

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
          limit: { type: SchemaType.NUMBER, description: 'Máximo de resultados (default 20)' },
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
          limit: { type: SchemaType.NUMBER, description: 'Máximo de resultados (default 20)' },
        },
      },
    },
  ];

  async execute(ownerId: string, name: string, args: ToolArgs): Promise<unknown> {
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
      default:
        return { error: `Herramienta desconocida: ${name}` };
    }
  }

  private farmAnimalWhere(ownerId: string) {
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
}
