import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { Corral, Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreateCorralDto } from './dto/create-corral.dto';
import { UpdateCorralDto } from './dto/update-corral.dto';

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
                    name: dto.name,
                    size: dto.size,
                    capacity: dto.capacity,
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
                where: { userId: ownerId, status: 'ACTIVE' },
                orderBy: { registerDate: 'desc' },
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
        if (dto.capacity !== undefined) {
            const assigned = await this.prisma.animal.count({
                where: { currentCorralId: id, status: 'ACTIVE' },
            });
            if (dto.capacity < assigned) {
                throw new BadRequestException(
                    `La capacidad no puede ser menor a los ${assigned} animales que ya están en el corral`,
                );
            }
        }

        return this.prisma.corral.update({
            where: { id },
            data: {
                ...(dto.name !== undefined ? { name: dto.name } : {}),
                ...(dto.size !== undefined ? { size: dto.size } : {}),
                ...(dto.capacity !== undefined ? { capacity: dto.capacity } : {}),
                ...(dto.status !== undefined ? { status: dto.status } : {}),
            },
        });
    }

    async remove(userId: string, id: string) {
        const ownerId = await this.ownerId(userId);
        await this.ensureCorralExists(ownerId, id);
        return this.prisma.corral.update({
            where: { id },
            data: { status: 'INACTIVE' },
        });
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

    private decorateCorral(
        corral: Corral,
        animalesActuales: number,
    ): CorralConMetricas {
        const capacidadDisponible = Math.max(
            corral.capacity - animalesActuales,
            0,
        );
        const ocupacionPorcentaje =
            corral.capacity > 0
                ? Number(((animalesActuales / corral.capacity) * 100).toFixed(2))
                : 0;

        return {
            ...corral,
            animalesActuales,
            capacidadDisponible,
            ocupacionPorcentaje,
        };
    }
}
