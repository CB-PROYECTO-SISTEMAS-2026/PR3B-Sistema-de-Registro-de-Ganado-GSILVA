import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { AnimalStatus } from '../../generated/prisma/enums';
import { CreateAnimalDto } from './dto/create-animal.dto';
import { ListAnimalQueryDto } from './dto/list-animal-query.dto';
import { UpdateAnimalDto } from './dto/update-animal.dto';

@Injectable()
export class AnimalService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateAnimalDto) {
    if (dto.currentCorralId) {
      await this.assertCorralHasRoom(userId, dto.currentCorralId);
    }
    try {
      return await this.prisma.animal.create({
        data: {
          ...dto,
          id: dto.id,
          birthDate: this.toOptionalDate(dto.birthDate),
          userId,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        if (dto.id) {
          const existing = await this.prisma.animal.findFirst({
            where: { id: dto.id, userId },
          });
          if (existing) {
            return existing;
          }
        }
        throw new ConflictException('Ya existe un animal con esa identificación en tu granja');
      }
      throw error;
    }
  }

  async findAll(userId: string, query: ListAnimalQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const where: Prisma.AnimalWhereInput = {
      userId,
      ...(query.category ? { category: query.category } : {}),
      ...(query.breed ? { breed: query.breed } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { tag: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.animal.findMany({
        where,
        orderBy: { registerDate: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.animal.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async summary(userId: string) {
    const [active, female, male, sold, dead] = await this.prisma.$transaction([
      this.prisma.animal.count({
        where: { userId, status: AnimalStatus.ACTIVE },
      }),
      this.prisma.animal.count({
        where: { userId, status: AnimalStatus.ACTIVE, gender: 'FEMALE' },
      }),
      this.prisma.animal.count({
        where: { userId, status: AnimalStatus.ACTIVE, gender: 'MALE' },
      }),
      this.prisma.animal.count({
        where: { userId, status: AnimalStatus.SOLD },
      }),
      this.prisma.animal.count({
        where: { userId, status: AnimalStatus.DEAD },
      }),
    ]);

    return { active, female, male, sold, dead };
  }

  async findOne(userId: string, id: string) {
    const animal = await this.prisma.animal.findFirst({
      where: { id, userId },
    });
    if (!animal) {
      throw new NotFoundException('Animal no encontrado');
    }
    return animal;
  }

  async update(userId: string, id: string, dto: UpdateAnimalDto) {
    const existing = await this.findOne(userId, id);
    const nextStatus = dto.status ?? existing.status;
    if (
      dto.currentCorralId &&
      nextStatus === AnimalStatus.ACTIVE &&
      (dto.currentCorralId !== existing.currentCorralId ||
        existing.status !== AnimalStatus.ACTIVE)
    ) {
      await this.assertCorralHasRoom(userId, dto.currentCorralId, id);
    }

    try {
      return await this.prisma.animal.update({
        where: { id },
        data: {
          tag: dto.tag,
          name: dto.name,
          gender: dto.gender,
          color: dto.color,
          category: dto.category,
          breed: dto.breed,
          observation: dto.observation,
          status: dto.status,
          currentCorralId: dto.currentCorralId,
          birthDate: this.toOptionalDate(dto.birthDate),
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Ya existe un animal con esa identificación en tu granja');
      }
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new BadRequestException('El corral asociado no existe');
      }
      if (error instanceof Prisma.PrismaClientValidationError) {
        throw new BadRequestException('Datos de animal inválidos');
      }
      throw error;
    }
  }

  private async assertCorralHasRoom(
    ownerId: string,
    corralId: string,
    animalId?: string,
  ) {
    const corral = await this.prisma.corral.findFirst({
      where: { id: corralId, userId: ownerId, status: 'ACTIVE' },
      select: { name: true, capacity: true },
    });
    if (!corral) {
      throw new BadRequestException('El corral seleccionado no existe');
    }
    const occupied = await this.prisma.animal.count({
      where: {
        currentCorralId: corralId,
        status: AnimalStatus.ACTIVE,
        ...(animalId ? { id: { not: animalId } } : {}),
      },
    });
    if (occupied >= corral.capacity) {
      throw new ConflictException(
        `El corral "${corral.name}" está lleno (${occupied}/${corral.capacity} animales)`,
      );
    }
  }

  private toOptionalDate(value?: string) {
    if (!value) return undefined;
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException('Fecha de nacimiento inválida');
    }
    return parsed;
  }

  async remove(userId: string, id: string) {
    await this.findOne(userId, id);
    return this.prisma.animal.update({
      where: { id },
      data: { status: AnimalStatus.INACTIVE },
    });
  }
}
