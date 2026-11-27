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
      name: 'getFarmSummary',
      description:
        'Resumen de la granja: cantidad de animales (activos, hembras, machos, vendidos, muertos), corrales y empleados.',
      parameters: { type: SchemaType.OBJECT, properties: {} },
    },
    {
      name: 'getCorralsSummary',
      description: 'Lista corrales activos con capacidad y cantidad de animales ocupando cada uno.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          limit: { type: SchemaType.NUMBER, description: 'Máximo de corrales (default 30)' },
        },
      },
    },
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
      name: 'getVaccinationSummary',
      description:
        'Vacunaciones recientes de la granja (detalle por animal y vacuna). Opcional: filtrar por vacuna o fechas.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          vaccineName: {
            type: SchemaType.STRING,
            description: 'Nombre parcial de la vacuna (ej. aftosa)',
          },
          from: { type: SchemaType.STRING, description: 'Fecha desde YYYY-MM-DD' },
          to: { type: SchemaType.STRING, description: 'Fecha hasta YYYY-MM-DD' },
          limit: { type: SchemaType.NUMBER, description: 'Máximo de resultados (default 30)' },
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
    {
      name: 'getWeightHistory',
      description: 'Historial de pesajes de un animal por id o tag (consulta).',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          animalId: { type: SchemaType.STRING },
          tag: { type: SchemaType.STRING },
          limit: { type: SchemaType.NUMBER, description: 'Máximo de resultados (default 20)' },
        },
      },
    },
    {
      name: 'getWeightSummary',
      description:
        'Resumen de pesajes de la granja: cuántos animales se pesaron, promedio de peso (último peso por animal activo) y los más pesados.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          top: {
            type: SchemaType.NUMBER,
            description: 'Cantidad de animales más pesados a devolver (default 10, máx 30)',
          },
        },
      },
    },
    {
      name: 'getBreedings',
      description:
        'Servicios reproductivos / preñeces de un animal (madre) por id o tag. Requiere plan con reproducción.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          animalId: { type: SchemaType.STRING },
          tag: { type: SchemaType.STRING },
          limit: { type: SchemaType.NUMBER, description: 'Máximo de resultados (default 20)' },
        },
      },
    },
    {
      name: 'getPregnantAnimals',
      description:
        'Vacas/hembras preñadas actuales y complicaciones reproductivas (pérdidas/abortos). Requiere plan con reproducción.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          includeComplications: {
            type: SchemaType.BOOLEAN,
            description: 'Si true (default), incluye pérdidas de preñez recientes',
          },
          limit: { type: SchemaType.NUMBER, description: 'Máximo de resultados (default 30)' },
        },
      },
    },
    {
      name: 'getStaff',
      description: 'Lista empleados/usuarios activos de la granja (roles y cantidad).',
      parameters: { type: SchemaType.OBJECT, properties: {} },
    },
    {
      name: 'getFinanceSummary',
      description:
        'Resumen financiero de la granja: ingresos, gastos y saldo por moneda. Requiere plan con finanzas.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          from: { type: SchemaType.STRING, description: 'Fecha desde YYYY-MM-DD' },
          to: { type: SchemaType.STRING, description: 'Fecha hasta YYYY-MM-DD' },
        },
      },
    },
    {
      name: 'getFinanceTransactions',
      description:
        'Movimientos financieros (ingresos/gastos) recientes. Requiere plan con finanzas.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          type: {
            type: SchemaType.STRING,
            description: 'INGRESO o GASTO (opcional)',
          },
          from: { type: SchemaType.STRING, description: 'Fecha desde YYYY-MM-DD' },
          to: { type: SchemaType.STRING, description: 'Fecha hasta YYYY-MM-DD' },
          limit: { type: SchemaType.NUMBER, description: 'Máximo de resultados (default 20)' },
        },
      },
    },
    {
      name: 'getReports',
      description:
        'Lista metadatos de reportes/archivos subidos de la granja (título, archivo, fecha). No lee el contenido del archivo.',
      parameters: {
        type: SchemaType.OBJECT,
        properties: {
          limit: { type: SchemaType.NUMBER, description: 'Máximo de resultados (default 20)' },
          query: {
            type: SchemaType.STRING,
            description: 'Filtro opcional por título o nombre de archivo',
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
      case 'getFarmSummary':
        return this.getFarmSummary(ownerId);
      case 'getCorralsSummary':
        return this.getCorralsSummary(ownerId, args);
      case 'getAnimalsByCorral':
        return this.getAnimalsByCorral(ownerId, args);
      case 'getAnimalDetail':
        return this.getAnimalDetail(ownerId, args);
      case 'getVaccinationHistory':
        return this.getVaccinationHistory(ownerId, args);
      case 'getVaccinationSummary':
        return this.getVaccinationSummary(ownerId, args);
      case 'getDeaths':
        return this.getDeaths(ownerId, args);
      case 'getActivitiesByAnimal':
        return this.getActivitiesByAnimal(ownerId, args);
      case 'getPending':
        return this.getPending(ownerId, args);
      case 'getWeightHistory':
        return this.getWeightHistory(ownerId, args);
      case 'getWeightSummary':
        return this.getWeightSummary(ownerId, args);
      case 'getBreedings':
        return this.getBreedings(userId, ownerId, args);
      case 'getPregnantAnimals':
        return this.getPregnantAnimals(userId, ownerId, args);
      case 'getStaff':
        return this.getStaff(ownerId);
      case 'getFinanceSummary':
        return this.getFinanceSummary(userId, ownerId, args);
      case 'getFinanceTransactions':
        return this.getFinanceTransactions(userId, ownerId, args);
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

  private parseLimit(args: ToolArgs, fallback = 20, max = 50) {
    return typeof args.limit === 'number' && args.limit > 0
      ? Math.min(args.limit, max)
      : fallback;
  }

  private parseDateRange(args: ToolArgs) {
    const from = typeof args.from === 'string' ? new Date(args.from) : undefined;
    const to = typeof args.to === 'string' ? new Date(args.to) : undefined;
    const date =
      from || to
        ? {
            ...(from && !Number.isNaN(from.getTime()) ? { gte: from } : {}),
            ...(to && !Number.isNaN(to.getTime()) ? { lte: to } : {}),
          }
        : undefined;
    return { from, to, date };
  }

  private async assertPlanFeature(
    userId: string,
    feature: 'REPRODUCTION' | 'FINANCE',
  ) {
    try {
      await this.planAccess.assertFeature(userId, feature);
      return null;
    } catch (error) {
      if (error instanceof ForbiddenException) {
        return {
          error: error.message,
          code: 'PLAN_FEATURE_REQUIRED',
          feature,
        };
      }
      throw error;
    }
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

  private async getFarmSummary(ownerId: string) {
    const animalWhere = this.farmAnimalWhere(ownerId);
    const [
      active,
      female,
      male,
      sold,
      dead,
      inactive,
      corrals,
      staffRows,
      farmSettings,
    ] = await Promise.all([
      this.prisma.animal.count({ where: { ...animalWhere, status: 'ACTIVE' } }),
      this.prisma.animal.count({
        where: { ...animalWhere, status: 'ACTIVE', gender: 'FEMALE' },
      }),
      this.prisma.animal.count({
        where: { ...animalWhere, status: 'ACTIVE', gender: 'MALE' },
      }),
      this.prisma.animal.count({ where: { ...animalWhere, status: 'SOLD' } }),
      this.prisma.animal.count({ where: { ...animalWhere, status: 'DEAD' } }),
      this.prisma.animal.count({ where: { ...animalWhere, status: 'INACTIVE' } }),
      this.prisma.corral.count({ where: { userId: ownerId, status: 'ACTIVE' } }),
      this.prisma.user.findMany({
        where: {
          status: 'ACTIVE',
          OR: [{ id: ownerId }, { userId: ownerId }],
        },
        select: { id: true, role: true },
      }),
      this.prisma.farmSettings.findUnique({
        where: { ownerId },
        select: { farmName: true },
      }),
    ]);

    const employees = staffRows.filter((u) => u.id !== ownerId);
    return {
      farmName: farmSettings?.farmName ?? null,
      animals: {
        active,
        female,
        male,
        sold,
        dead,
        inactive,
        totalRegistered: active + sold + dead + inactive,
      },
      corrals,
      staff: {
        totalActiveUsers: staffRows.length,
        employees: employees.length,
        byRole: staffRows.reduce<Record<string, number>>((acc, u) => {
          acc[u.role] = (acc[u.role] ?? 0) + 1;
          return acc;
        }, {}),
      },
    };
  }

  private async getCorralsSummary(ownerId: string, args: ToolArgs) {
    const limit = this.parseLimit(args, 30, 50);
    const corrals = await this.prisma.corral.findMany({
      where: { userId: ownerId, status: 'ACTIVE' },
      select: {
        id: true,
        name: true,
        capacity: true,
        size: true,
        _count: {
          select: { Animal: { where: { status: 'ACTIVE' } } },
        },
      },
      orderBy: { name: 'asc' },
      take: limit,
    });

    return {
      count: corrals.length,
      corrals: corrals.map(({ _count, ...c }) => ({
        ...c,
        animals: _count.Animal,
        freeSlots:
          typeof c.capacity === 'number' ? Math.max(c.capacity - _count.Animal, 0) : null,
      })),
    };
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
        vaccines: v.VaccinationDetail.map((d) => ({
          ...d.Vaccine,
          doseAmount: d.doseAmount,
        })),
      })),
    };
  }

  private async getVaccinationSummary(ownerId: string, args: ToolArgs) {
    const limit = this.parseLimit(args, 30, 50);
    const { date } = this.parseDateRange(args);
    const vaccineName =
      typeof args.vaccineName === 'string' ? args.vaccineName.trim() : '';

    const vaccinations = await this.prisma.vaccination.findMany({
      where: {
        OR: [{ userId: ownerId }, { User: { userId: ownerId } }],
        ...(date ? { date } : {}),
        ...(vaccineName
          ? {
              VaccinationDetail: {
                some: {
                  Vaccine: { name: { contains: vaccineName, mode: 'insensitive' } },
                },
              },
            }
          : {}),
      },
      include: {
        Animal: { select: { id: true, tag: true, name: true, status: true } },
        VaccinationDetail: {
          include: {
            Vaccine: {
              select: { id: true, name: true, dose: true, administrationRoute: true },
            },
          },
        },
      },
      orderBy: { date: 'desc' },
      take: limit,
    });

    const byVaccine = new Map<string, number>();
    for (const v of vaccinations) {
      for (const d of v.VaccinationDetail) {
        const key = d.Vaccine.name;
        byVaccine.set(key, (byVaccine.get(key) ?? 0) + 1);
      }
    }

    return {
      count: vaccinations.length,
      animalsVaccinated: new Set(vaccinations.map((v) => v.animalId)).size,
      byVaccine: [...byVaccine.entries()].map(([name, applications]) => ({
        name,
        applications,
      })),
      vaccinations: vaccinations.map((v) => ({
        id: v.id,
        date: v.date,
        observation: v.observation,
        animal: v.Animal,
        vaccines: v.VaccinationDetail.map((d) => ({
          ...d.Vaccine,
          doseAmount: d.doseAmount,
        })),
      })),
    };
  }

  private async getDeaths(ownerId: string, args: ToolArgs) {
    const { date } = this.parseDateRange(args);
    const limit = this.parseLimit(args, 20, 50);

    const deaths = await this.prisma.death.findMany({
      where: {
        OR: [{ userId: ownerId }, { User: { userId: ownerId } }],
        ...(date ? { date } : {}),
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
    const limit = this.parseLimit(args, 20, 50);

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
    const limit = this.parseLimit(args, 20, 50);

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

  private async getWeightSummary(ownerId: string, args: ToolArgs) {
    const top =
      typeof args.top === 'number' && args.top > 0 ? Math.min(args.top, 30) : 10;

    const details = await this.prisma.weightingDetail.findMany({
      where: {
        Weighting: this.farmUserWhere(ownerId),
        Animal: { ...this.farmAnimalWhere(ownerId), status: 'ACTIVE' },
      },
      select: {
        weight: true,
        date: true,
        animalId: true,
        Animal: { select: { id: true, tag: true, name: true, breed: true, gender: true } },
        Weighting: { select: { date: true } },
      },
      orderBy: [{ date: 'desc' }, { Weighting: { date: 'desc' } }],
    });

    const latestByAnimal = new Map<
      string,
      {
        animal: (typeof details)[number]['Animal'];
        weightKg: number;
        date: Date;
      }
    >();

    for (const d of details) {
      if (latestByAnimal.has(d.animalId)) continue;
      latestByAnimal.set(d.animalId, {
        animal: d.Animal,
        weightKg: d.weight,
        date: d.date ?? d.Weighting.date,
      });
    }

    const latest = [...latestByAnimal.values()];
    const averageWeightKg =
      latest.length > 0
        ? Math.round(
            (latest.reduce((sum, item) => sum + item.weightKg, 0) / latest.length) * 100,
          ) / 100
        : null;

    const heaviest = [...latest]
      .sort((a, b) => b.weightKg - a.weightKg)
      .slice(0, top);

    const sessions = await this.prisma.weighting.count({
      where: this.farmUserWhere(ownerId),
    });

    return {
      animalsWeighed: latest.length,
      weighingSessions: sessions,
      weighingRecords: details.length,
      averageWeightKg,
      note: 'El promedio y los más pesados usan el último peso registrado de cada animal activo.',
      heaviest,
    };
  }

  private async getBreedings(userId: string, ownerId: string, args: ToolArgs) {
    const denied = await this.assertPlanFeature(userId, 'REPRODUCTION');
    if (denied) return denied;

    const animal = await this.resolveAnimal(ownerId, args);
    if (!animal) return { error: 'Animal no encontrado. Indica animalId o tag (madre).' };
    const limit = this.parseLimit(args, 20, 50);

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

  private async getPregnantAnimals(userId: string, ownerId: string, args: ToolArgs) {
    const denied = await this.assertPlanFeature(userId, 'REPRODUCTION');
    if (denied) return denied;

    const limit = this.parseLimit(args, 30, 50);
    const includeComplications = args.includeComplications !== false;

    const pregnant = await this.prisma.breeding.findMany({
      where: {
        ...this.farmUserWhere(ownerId),
        pregnancyState: 'PREGNANT',
      },
      select: {
        id: true,
        type: true,
        pregnancyState: true,
        date: true,
        dueDate: true,
        Mother: {
          select: {
            id: true,
            tag: true,
            name: true,
            breed: true,
            status: true,
            Corral: { select: { id: true, name: true } },
          },
        },
        Father: { select: { id: true, tag: true, name: true } },
        PregnancyChecks: {
          select: { id: true, date: true, method: true, diagnosis: true },
          take: 2,
          orderBy: { date: 'desc' },
        },
      },
      orderBy: [{ dueDate: 'asc' }, { date: 'desc' }],
      take: limit,
    });

    let complications: unknown[] = [];
    if (includeComplications) {
      complications = await this.prisma.pregnancyLoss.findMany({
        where: this.farmUserWhere(ownerId),
        select: {
          id: true,
          type: true,
          date: true,
          probableCause: true,
          observation: true,
          Breeding: {
            select: {
              id: true,
              pregnancyState: true,
              Mother: { select: { id: true, tag: true, name: true } },
            },
          },
        },
        orderBy: { date: 'desc' },
        take: limit,
      });
    }

    return {
      pregnantCount: pregnant.length,
      pregnant: pregnant.map((b) => ({
        breedingId: b.id,
        type: b.type,
        serviceDate: b.date,
        dueDate: b.dueDate,
        mother: b.Mother,
        father: b.Father,
        latestChecks: b.PregnancyChecks,
      })),
      complicationsCount: complications.length,
      complications,
    };
  }

  private async getStaff(ownerId: string) {
    const users = await this.prisma.user.findMany({
      where: {
        status: 'ACTIVE',
        OR: [{ id: ownerId }, { userId: ownerId }],
      },
      select: {
        id: true,
        firstName: true,
        secondName: true,
        lastName: true,
        email: true,
        role: true,
        CustomRole: { select: { id: true, name: true } },
        registerDate: true,
      },
      orderBy: [{ role: 'asc' }, { firstName: 'asc' }],
    });

    const employees = users.filter((u) => u.id !== ownerId);
    return {
      totalActiveUsers: users.length,
      employeesCount: employees.length,
      owner: users.find((u) => u.id === ownerId) ?? null,
      employees,
      byRole: users.reduce<Record<string, number>>((acc, u) => {
        acc[u.role] = (acc[u.role] ?? 0) + 1;
        return acc;
      }, {}),
    };
  }

  private async getFinanceSummary(userId: string, ownerId: string, args: ToolArgs) {
    const denied = await this.assertPlanFeature(userId, 'FINANCE');
    if (denied) return denied;

    const { date } = this.parseDateRange(args);
    const transactions = await this.prisma.transaction.findMany({
      where: {
        ownerId,
        ...(date ? { date } : {}),
      },
      select: { type: true, category: true, amount: true, currency: true },
    });

    const byCurrency = new Map<
      string,
      { currency: string; totalIncome: number; totalExpenses: number; balance: number; count: number }
    >();
    const byCategory = new Map<
      string,
      { type: string; category: string; currency: string; amount: number }
    >();

    for (const t of transactions) {
      const amount = Number(t.amount);
      const cur = byCurrency.get(t.currency) ?? {
        currency: t.currency,
        totalIncome: 0,
        totalExpenses: 0,
        balance: 0,
        count: 0,
      };
      cur.count += 1;
      if (t.type === 'INGRESO') {
        cur.totalIncome += amount;
        cur.balance += amount;
      } else {
        cur.totalExpenses += amount;
        cur.balance -= amount;
      }
      byCurrency.set(t.currency, cur);

      const key = `${t.type}|${t.category}|${t.currency}`;
      const cat = byCategory.get(key) ?? {
        type: t.type,
        category: t.category,
        currency: t.currency,
        amount: 0,
      };
      cat.amount += amount;
      byCategory.set(key, cat);
    }

    const round = (n: number) => Math.round(n * 100) / 100;

    return {
      transactionCount: transactions.length,
      totals: [...byCurrency.values()].map((t) => ({
        ...t,
        totalIncome: round(t.totalIncome),
        totalExpenses: round(t.totalExpenses),
        balance: round(t.balance),
      })),
      byCategory: [...byCategory.values()]
        .map((c) => ({ ...c, amount: round(c.amount) }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 20),
    };
  }

  private async getFinanceTransactions(userId: string, ownerId: string, args: ToolArgs) {
    const denied = await this.assertPlanFeature(userId, 'FINANCE');
    if (denied) return denied;

    const limit = this.parseLimit(args, 20, 50);
    const { date } = this.parseDateRange(args);
    const typeRaw = typeof args.type === 'string' ? args.type.trim().toUpperCase() : '';
    const type =
      typeRaw === 'INGRESO' || typeRaw === 'GASTO' ? typeRaw : undefined;

    const transactions = await this.prisma.transaction.findMany({
      where: {
        ownerId,
        ...(type ? { type } : {}),
        ...(date ? { date } : {}),
      },
      select: {
        id: true,
        type: true,
        category: true,
        amount: true,
        currency: true,
        date: true,
        description: true,
        RegisteredBy: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: limit,
    });

    return {
      count: transactions.length,
      transactions: transactions.map((t) => ({
        ...t,
        amount: Number(t.amount),
      })),
    };
  }

  private async getReports(ownerId: string, args: ToolArgs) {
    const limit = this.parseLimit(args, 20, 50);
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
      note: 'Solo metadatos; el contenido del archivo no está disponible vía chat.',
      reports,
    };
  }
}
