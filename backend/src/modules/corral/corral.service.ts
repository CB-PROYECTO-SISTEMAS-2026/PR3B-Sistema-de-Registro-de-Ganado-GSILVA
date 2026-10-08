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
        return this.prisma.corral.create({
            data: {
                id: dto.id,
                nombre: dto.nombre,
                hectareas: dto.hectareas,
                capacidadMaxima: dto.capacidadMaxima,
                userId,
            },
        });
    }

    async findAll(userId: string) {
        const [corrales, ocupacion] = await this.prisma.$transaction([
            this.prisma.corral.findMany({
                where: { userId },
                orderBy: { createdAt: 'desc' },
            }),
            this.prisma.animal.groupBy({
                by: ['currentCorralId'],
                where: { userId, currentCorralId: { not: null } },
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

    async findOne(userId: string, id: string) {
        const corral = await this.prisma.corral.findFirst({ where: { id, userId } });
        if (!corral) {
            throw new NotFoundException('Corral no encontrado');
        }

        return this.decorateCorral(corral, await this.countAnimalsInCorral(userId, id));
    }

    async update(userId: string, id: string, dto: UpdateCorralDto) {
        await this.ensureCorralExists(userId, id);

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
        await this.ensureCorralExists(userId, id);
        await this.prisma.corral.delete({ where: { id } });
    }

    async compare(userId: string, ids: string[]) {
        const uniqueIds = [...new Set(ids)];
        if (uniqueIds.length < 2) {
            throw new BadRequestException('Debes comparar al menos 2 corrales');
        }

        const [corrales, ocupacion] = await this.prisma.$transaction([
            this.prisma.corral.findMany({
                where: { id: { in: uniqueIds }, userId },
            }),
            this.prisma.animal.groupBy({
                by: ['currentCorralId'],
                where: { userId, currentCorralId: { in: uniqueIds } },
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
        if (dto.corralOrigen === dto.corralDestino) {
            throw new BadRequestException('El corral de origen y destino debe ser distinto');
        }

        const [corralOrigen, corralDestino, animalesCoincidentes] =
            await this.prisma.$transaction([
                this.prisma.corral.findFirst({ where: { id: dto.corralOrigen, userId } }),
                this.prisma.corral.findFirst({ where: { id: dto.corralDestino, userId } }),
                this.prisma.animal.count({
                    where: this.buildAnimalFilter(userId, dto),
                }),
            ]);

        if (!corralOrigen) {
            throw new NotFoundException('Corral de origen no encontrado');
        }
        if (!corralDestino) {
            throw new NotFoundException('Corral de destino no encontrado');
        }

        const ocupacionDestino = await this.countAnimalsInCorral(userId, dto.corralDestino);
        const espacioDisponible = corralDestino.capacidadMaxima - ocupacionDestino;

        if (animalesCoincidentes === 0) {
            return {
                moved: 0,
                matched: 0,
                preview: Boolean(dto.preview),
                corralOrigen: this.decorateCorral(corralOrigen, await this.countAnimalsInCorral(userId, dto.corralOrigen)),
                corralDestino: this.decorateCorral(corralDestino, ocupacionDestino),
            };
        }

        if (animalesCoincidentes > espacioDisponible) {
            throw new ConflictException('El corral de destino no tiene capacidad suficiente');
        }

        if (dto.preview) {
            return {
                moved: 0,
                matched: animalesCoincidentes,
                preview: true,
                corralOrigen: this.decorateCorral(
                    corralOrigen,
                    await this.countAnimalsInCorral(userId, dto.corralOrigen),
                ),
                corralDestino: this.decorateCorral(
                    corralDestino,
                    ocupacionDestino,
                ),
            };
        }

        const result = await this.prisma.animal.updateMany({
            where: this.buildAnimalFilter(userId, dto),
            data: {
                currentCorralId: dto.corralDestino,
            },
        });

        return {
            moved: result.count,
            matched: animalesCoincidentes,
            preview: false,
            corralOrigen: this.decorateCorral(
                corralOrigen,
                await this.countAnimalsInCorral(userId, dto.corralOrigen),
            ),
            corralDestino: this.decorateCorral(
                corralDestino,
                await this.countAnimalsInCorral(userId, dto.corralDestino),
            ),
        };
    }

    private async ensureCorralExists(userId: string, id: string) {
        const corral = await this.prisma.corral.findFirst({ where: { id, userId } });
        if (!corral) {
            throw new NotFoundException('Corral no encontrado');
        }
        return corral;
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
