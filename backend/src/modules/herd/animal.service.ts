import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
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
    try {
      return await this.prisma.animal.create({
        data: {
          ...dto,
          id: dto.id,
          birthDate: dto.birthDate ? new Date(dto.birthDate) : undefined,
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
        throw new ConflictException('Ya existe un animal con ese ID/tag');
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
    await this.findOne(userId, id);

    try {
      return await this.prisma.animal.update({
        where: { id },
        data: {
          ...dto,
          birthDate: dto.birthDate ? new Date(dto.birthDate) : undefined,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Ya existe un animal con ese ID/tag');
      }
      throw error;
    }
  }

  async remove(userId: string, id: string) {
    await this.findOne(userId, id);
    await this.prisma.animal.delete({ where: { id } });
  }
}
