import {
    Injectable,
    Logger,
    NotFoundException,
    ForbiddenException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { farmOwnerId } from '../../common/farm/farm-owner';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CreateNoveltyDto } from './dto/create-novelty.dto';
import { UpdateNoveltyDto } from './dto/update-novelty.dto';
import { ListNoveltyQueryDto } from './dto/list-novelty-query.dto';
import { NotificationService } from '../notification/notification.service';

@Injectable()
export class NoveltyService {
    private readonly logger = new Logger(NoveltyService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly notificationService: NotificationService,
    ) { }

    private async ownerId(userId: string): Promise<string> {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, userId: true, role: true },
        });
        if (!user) throw new NotFoundException('Usuario no encontrado');
        return farmOwnerId(user);
    }

    async create(userId: string, dto: CreateNoveltyDto) {
        const ownerId = await this.ownerId(userId);

        if (dto.id) {
            const existing = await this.prisma.novelty.findUnique({
                where: { id: dto.id },
            });
            if (existing) {
                return existing;
            }
        }

        const createdNovelty = await this.prisma.novelty.create({
            data: {
                id: dto.id,
                title: dto.title,
                description: dto.description,
                type: dto.type,
                location: dto.location,
                userId,
                ownerId,
            },
        });

        try {
            const members = await this.prisma.user.findMany({
                where: {
                    OR: [
                        { id: ownerId },
                        { userId: ownerId },
                    ],
                    NOT: { id: userId },
                },
                select: { id: true },
            });

            await this.notificationService.createForNovelty(
                userId,
                createdNovelty.id,
                members.map((member) => member.id),
                'Nueva novedad registrada',
                `${dto.title} · ${dto.type}`,
            );
        } catch (error) {
            this.logger.warn(
                `No se pudieron crear las notificaciones de la novedad ${createdNovelty.id}: ${error instanceof Error ? error.message : 'error desconocido'}`,
            );
        }

        return createdNovelty;
    }

    async findAll(userId: string, query: ListNoveltyQueryDto) {
        const ownerId = await this.ownerId(userId);
        const page = query.page ?? 1;
        const limit = query.limit ?? 20;

        const where: Prisma.NoveltyWhereInput = {
            ownerId,
            ...(query.type ? { type: query.type } : {}),
            ...(query.from || query.to
                ? {
                    registerDate: {
                        ...(query.from ? { gte: new Date(query.from) } : {}),
                        ...(query.to ? { lte: new Date(query.to) } : {}),
                    },
                }
                : {}),
        };

        const [items, total] = await this.prisma.$transaction([
            this.prisma.novelty.findMany({
                where,
                include: {
                    User: { select: { id: true, firstName: true, lastName: true } },
                },
                orderBy: { registerDate: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.novelty.count({ where }),
        ]);

        return { items, total, page, limit };
    }

    async findOne(userId: string, id: string) {
        const ownerId = await this.ownerId(userId);
        const novelty = await this.prisma.novelty.findFirst({
            where: { id, ownerId },
            include: {
                User: { select: { id: true, firstName: true, lastName: true } },
            },
        });

        if (!novelty) {
            throw new NotFoundException('Novedad no encontrada');
        }

        return novelty;
    }

    async update(userId: string, id: string, dto: UpdateNoveltyDto) {
        const ownerId = await this.ownerId(userId);
        const novelty = await this.prisma.novelty.findFirst({
            where: { id, ownerId },
        });

        if (!novelty) {
            throw new NotFoundException('Novedad no encontrada');
        }

        // Solo OWNER o el autor pueden editar
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { role: true },
        });

        if (userId !== novelty.userId && user?.role !== 'OWNER') {
            throw new ForbiddenException('No tienes permiso para editar esta novedad');
        }

        return this.prisma.novelty.update({
            where: { id },
            data: {
                title: dto.title,
                description: dto.description,
                type: dto.type,
                location: dto.location,
            },
            include: {
                User: { select: { id: true, firstName: true, lastName: true } },
            },
        });
    }

    async remove(userId: string, id: string) {
        const ownerId = await this.ownerId(userId);
        const novelty = await this.prisma.novelty.findFirst({
            where: { id, ownerId },
        });

        if (!novelty) {
            throw new NotFoundException('Novedad no encontrada');
        }

        // Solo OWNER puede eliminar
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { role: true },
        });

        if (user?.role !== 'OWNER') {
            throw new ForbiddenException('Solo el administrador puede eliminar novedades');
        }

        await this.prisma.novelty.delete({ where: { id } });
    }
}
