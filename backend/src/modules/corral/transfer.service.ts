import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreateTransferDto } from './dto/create-transfer.dto';

@Injectable()
export class TransferService {
    constructor(private readonly prisma: PrismaService) { }

    async create(userId: string, dto: CreateTransferDto) {
        const ownerId = await this.ownerId(userId);

        if (dto.id) {
            const existing = await this.findExisting(dto.id);
            if (existing) return existing;
        }

        const animalIds = [...new Set(dto.details.map((detail) => detail.animalId))];
        if (animalIds.length !== dto.details.length) {
            throw new BadRequestException('Hay animales repetidos en el traslado');
        }
        const detailIdByAnimal = new Map(dto.details.map((detail) => [detail.animalId, detail.id]));
        const corralToId = dto.corralToId ?? null;

        try {
            return await this.prisma.$transaction(async (tx) => {
                const corralTo = corralToId
                    ? await tx.corral.findFirst({
                        where: { id: corralToId, userId: ownerId, status: 'ACTIVE' },
                    })
                    : null;
                if (corralToId && !corralTo) {
                    throw new NotFoundException('Corral de destino no encontrado');
                }

                const animals = await tx.animal.findMany({
                    where: { id: { in: animalIds }, userId: ownerId, status: 'ACTIVE' },
                    select: { id: true, currentCorralId: true },
                });
                if (animals.length !== animalIds.length) {
                    throw new ConflictException(
                        'Uno o más animales no están activos o no pertenecen a la granja',
                    );
                }

                const toMove = animals.filter((animal) => animal.currentCorralId !== corralToId);
                if (toMove.length === 0) {
                    throw new ConflictException('Los animales seleccionados ya están en el corral de destino');
                }

                if (corralTo) {
                    const occupied = await tx.animal.count({
                        where: { userId: ownerId, currentCorralId: corralTo.id, status: 'ACTIVE' },
                    });
                    if (occupied + toMove.length > corralTo.capacity) {
                        const free = Math.max(corralTo.capacity - occupied, 0);
                        throw new ConflictException(
                            `El corral de destino solo tiene ${free} espacios libres`,
                        );
                    }
                }

                const transfer = await tx.transfer.create({
                    data: {
                        id: dto.id,
                        corralToId,
                        date: dto.date ? new Date(dto.date) : undefined,
                        observation: dto.observation?.trim() || null,
                        userId,
                        TransferDetail: {
                            create: toMove.map((animal) => ({
                                id: detailIdByAnimal.get(animal.id),
                                animalId: animal.id,
                                corralFromId: animal.currentCorralId,
                            })),
                        },
                    },
                    include: { TransferDetail: true },
                });

                await tx.animal.updateMany({
                    where: { id: { in: toMove.map((animal) => animal.id) } },
                    data: { currentCorralId: corralToId },
                });

                return transfer;
            }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2002' &&
                dto.id
            ) {
                const existing = await this.findExisting(dto.id);
                if (existing) return existing;
            }
            throw error;
        }
    }

    private findExisting(id: string) {
        return this.prisma.transfer.findUnique({
            where: { id },
            include: { TransferDetail: true },
        });
    }

    private async ownerId(userId: string): Promise<string> {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, userId: true, role: true },
        });
        if (!user) throw new NotFoundException('Usuario no encontrado');
        return user.role === 'OWNER' ? user.id : user.userId ?? user.id;
    }
}
