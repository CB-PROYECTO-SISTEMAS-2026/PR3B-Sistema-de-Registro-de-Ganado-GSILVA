import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { Corral, Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreateCorralDto } from './dto/create-corral.dto';
import { UpdateCorralDto } from './dto/update-corral.dto';
import { MassMoveAnimalsDto } from './dto/mass-move-animals.dto';
import { AssignAnimalsDto } from './dto/assign-animals.dto';
import { ListUnassignedAnimalsQueryDto } from './dto/list-unassigned-animals-query.dto';

const MONTHS_IN_MS = 30.4375 * 24 * 60 * 60 * 1000;

type CorralConMetricas = Corral & {
    animalesActuales: number;
    capacidadDisponible: number;
    ocupacionPorcentaje: number;
};

@Injectable()
export class CorralService {
    constructor(private readonly prisma: PrismaService) { }

    async create(userId: string, dto: CreateCorralDto) {
        const ownerId = await this.ownerId(userId);
        try {
            return await this.prisma.corral.create({
                data: {
                    id: dto.id,
                    nombre: dto.nombre,
                    hectareas: dto.hectareas,
                    capacidadMaxima: dto.capacidadMaxima,
                    userId: ownerId,
                },
            });
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2002' &&
                dto.id
            ) {
                const existing = await this.prisma.corral.findFirst({
                    where: { id: dto.id, userId: ownerId },
                });
                if (existing) return existing;
            }
            throw error;
        }
    }

    async findAll(userId: string) {
        const ownerId = await this.ownerId(userId);
        const [corrales, ocupacion] = await this.prisma.$transaction([
            this.prisma.corral.findMany({
                where: { userId: ownerId },
                orderBy: { createdAt: 'desc' },
            }),
            this.prisma.animal.groupBy({
                by: ['currentCorralId'],
                where: { userId: ownerId, currentCorralId: { not: null } },
                _count: { _all: true },
            }),
        ]);

        const ocupacionPorCorral = new Map<string, number>();
        for (const item of ocupacion) {
            if (item.currentCorralId) {
                ocupacionPorCorral.set(item.currentCorralId, item._count._all);
            }
        }

        const items = corrales.map((corral) =>
            this.decorateCorral(corral, ocupacionPorCorral.get(corral.id) ?? 0),
        );

        return { items, total: items.length };
    }

    async findUnassignedAnimals(userId: string, query: ListUnassignedAnimalsQueryDto) {
        const ownerId = await this.ownerId(userId);
        const page = query.page ?? 1;
        const limit = query.limit ?? 100;
        const where = { userId: ownerId, status: 'ACTIVE' as const, currentCorralId: null };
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

    async findOne(userId: string, id: string) {
        const ownerId = await this.ownerId(userId);
        const corral = await this.prisma.corral.findFirst({ where: { id, userId: ownerId } });
        if (!corral) {
            throw new NotFoundException('Corral no encontrado');
        }

        return this.decorateCorral(corral, await this.countAnimalsInCorral(ownerId, id));
    }

    async update(userId: string, id: string, dto: UpdateCorralDto) {
        const ownerId = await this.ownerId(userId);
        await this.ensureCorralExists(ownerId, id);

        return this.prisma.corral.update({
            where: { id },
            data: {
                ...(dto.nombre !== undefined ? { nombre: dto.nombre } : {}),
                ...(dto.hectareas !== undefined ? { hectareas: dto.hectareas } : {}),
                ...(dto.capacidadMaxima !== undefined
                    ? { capacidadMaxima: dto.capacidadMaxima }
                    : {}),
            },
        });
    }

    async remove(userId: string, id: string) {
        const ownerId = await this.ownerId(userId);
        await this.ensureCorralExists(ownerId, id);
        await this.prisma.corral.delete({ where: { id } });
    }

    async compare(userId: string, ids: string[]) {
        const ownerId = await this.ownerId(userId);
        const uniqueIds = [...new Set(ids)];
        if (uniqueIds.length < 2) {
            throw new BadRequestException('Debes comparar al menos 2 corrales');
        }

        const [corrales, ocupacion] = await this.prisma.$transaction([
            this.prisma.corral.findMany({
                where: { id: { in: uniqueIds }, userId: ownerId },
            }),
            this.prisma.animal.groupBy({
                by: ['currentCorralId'],
                where: { userId: ownerId, currentCorralId: { in: uniqueIds } },
                _count: { _all: true },
            }),
        ]);

        if (corrales.length !== uniqueIds.length) {
            throw new NotFoundException('Uno o más corrales no fueron encontrados');
        }

        const corralPorId = new Map(corrales.map((corral) => [corral.id, corral]));
        const ocupacionPorCorral = new Map<string, number>();
        for (const item of ocupacion) {
            if (item.currentCorralId) {
                ocupacionPorCorral.set(item.currentCorralId, item._count._all);
            }
        }

        const items = uniqueIds.map((id) =>
            this.decorateCorral(corralPorId.get(id)!, ocupacionPorCorral.get(id) ?? 0),
        );

        return { items };
    }

    async moveAnimals(userId: string, dto: MassMoveAnimalsDto) {
        const ownerId = await this.ownerId(userId);
        if (dto.corralOrigen === dto.corralDestino) {
            throw new BadRequestException('El corral de origen y destino debe ser distinto');
        }

        return this.prisma.$transaction(async (tx) => {
            const [corralOrigen, corralDestino, animalesCoincidentes] = await Promise.all([
                tx.corral.findFirst({ where: { id: dto.corralOrigen, userId: ownerId } }),
                tx.corral.findFirst({ where: { id: dto.corralDestino, userId: ownerId } }),
                tx.animal.count({ where: this.buildAnimalFilter(ownerId, dto) }),
            ]);

            if (!corralOrigen) throw new NotFoundException('Corral de origen no encontrado');
            if (!corralDestino) throw new NotFoundException('Corral de destino no encontrado');

            const [ocupacionOrigen, ocupacionDestino] = await Promise.all([
                tx.animal.count({ where: { userId: ownerId, currentCorralId: dto.corralOrigen } }),
                tx.animal.count({ where: { userId: ownerId, currentCorralId: dto.corralDestino } }),
            ]);
            const decorateResult = (moved: number, preview: boolean, destinationOccupancy: number) => ({
                moved,
                matched: animalesCoincidentes,
                preview,
                corralOrigen: this.decorateCorral(corralOrigen, ocupacionOrigen - moved),
                corralDestino: this.decorateCorral(corralDestino, destinationOccupancy),
            });

            if (animalesCoincidentes === 0) return decorateResult(0, Boolean(dto.preview), ocupacionDestino);
            if (animalesCoincidentes > corralDestino.capacidadMaxima - ocupacionDestino) {
                throw new ConflictException('El corral de destino no tiene capacidad suficiente');
            }
            if (dto.preview) return decorateResult(0, true, ocupacionDestino);

            const result = await tx.animal.updateMany({
                where: this.buildAnimalFilter(ownerId, dto),
                data: { currentCorralId: dto.corralDestino },
            });
            return decorateResult(result.count, false, ocupacionDestino + result.count);
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    }

    async assignAnimals(userId: string, dto: AssignAnimalsDto) {
        const ownerId = await this.ownerId(userId);
        return this.prisma.$transaction(async (tx) => {
            const corral = await tx.corral.findFirst({
                where: { id: dto.corralId, userId: ownerId },
            });
            if (!corral) throw new NotFoundException('Corral no encontrado');

            const animals = await tx.animal.findMany({
                where: {
                    id: { in: dto.animalIds },
                    userId: ownerId,
                    status: 'ACTIVE',
                    currentCorralId: null,
                },
                select: { id: true },
            });
            if (animals.length !== dto.animalIds.length) {
                throw new ConflictException(
                    'Uno o más animales ya están asignados, no están activos o no pertenecen a la granja',
                );
            }

            const occupied = await tx.animal.count({
                where: { userId: ownerId, currentCorralId: corral.id },
            });
            if (occupied + animals.length > corral.capacidadMaxima) {
                throw new ConflictException('El corral no tiene capacidad suficiente');
            }

            const updated = await tx.animal.updateMany({
                where: {
                    id: { in: dto.animalIds },
                    userId: ownerId,
                    status: 'ACTIVE',
                    currentCorralId: null,
                },
                data: { currentCorralId: corral.id },
            });
            if (updated.count !== dto.animalIds.length) {
                throw new ConflictException('La asignación cambió mientras se procesaba');
            }

            return {
                assigned: updated.count,
                corral: this.decorateCorral(corral, occupied + updated.count),
            };
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    }

    private async ensureCorralExists(userId: string, id: string) {
        const corral = await this.prisma.corral.findFirst({ where: { id, userId } });
        if (!corral) {
            throw new NotFoundException('Corral no encontrado');
        }
        return corral;
    }

    private async ownerId(userId: string): Promise<string> {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, userId: true, role: true },
        });
        if (!user) throw new NotFoundException('Usuario no encontrado');
        return user.role === 'OWNER' ? user.id : user.userId ?? user.id;
    }

    private async countAnimalsInCorral(userId: string, id: string) {
        return this.prisma.animal.count({ where: { userId, currentCorralId: id } });
    }

    private buildAnimalFilter(userId: string, dto: MassMoveAnimalsDto): Prisma.AnimalWhereInput {
        if (dto.edadMinima !== undefined && dto.edadMaxima !== undefined && dto.edadMinima > dto.edadMaxima) {
            throw new BadRequestException('La edad mínima no puede ser mayor que la edad máxima');
        }

        const where: Prisma.AnimalWhereInput = {
            userId,
            currentCorralId: dto.corralOrigen,
            status: 'ACTIVE',
            ...(dto.sexo ? { gender: dto.sexo } : {}),
            ...(dto.categoria ? { category: dto.categoria } : {}),
        };

        const minBirthDate = dto.edadMaxima !== undefined
            ? new Date(Date.now() - dto.edadMaxima * MONTHS_IN_MS)
            : undefined;
        const maxBirthDate = dto.edadMinima !== undefined
            ? new Date(Date.now() - dto.edadMinima * MONTHS_IN_MS)
            : undefined;

        if (minBirthDate || maxBirthDate) {
            where.birthDate = {
                ...(minBirthDate ? { gte: minBirthDate } : {}),
                ...(maxBirthDate ? { lte: maxBirthDate } : {}),
            };
        }

        return where;
    }

    private decorateCorral(
        corral: Corral,
        animalesActuales: number,
    ): CorralConMetricas {
        const capacidadDisponible = Math.max(
            corral.capacidadMaxima - animalesActuales,
            0,
        );
        const ocupacionPorcentaje =
            corral.capacidadMaxima > 0
                ? Number(((animalesActuales / corral.capacidadMaxima) * 100).toFixed(2))
                : 0;

        return {
            ...corral,
            animalesActuales,
            capacidadDisponible,
            ocupacionPorcentaje,
        };
    }
}
