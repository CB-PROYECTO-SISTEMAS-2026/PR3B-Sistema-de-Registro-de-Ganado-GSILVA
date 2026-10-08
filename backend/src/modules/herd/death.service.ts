import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { AnimalStatus } from '../../generated/prisma/enums';
import { CreateDeathDto } from './dto/create-death.dto';

@Injectable()
export class DeathService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateDeathDto) {
    const animal = await this.prisma.animal.findFirst({
      where: { id: dto.animalId, userId },
    });
    if (!animal) {
      throw new NotFoundException('Animal no encontrado');
    }

    const existing = await this.prisma.death.findUnique({
      where: { animalId: dto.animalId },
    });
    if (existing) {
      if (dto.id && existing.id === dto.id) {
        return existing;
      }
      throw new ConflictException('Este animal ya tiene un registro de muerte');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const death = await tx.death.create({
          data: {
            id: dto.id,
            animalId: dto.animalId,
            date: new Date(dto.date),
            cause: dto.cause,
            observations: dto.observations,
            userId,
          },
        });

        await tx.animal.update({
          where: { id: dto.animalId },
          data: { status: AnimalStatus.DEAD },
        });

        return death;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const retry = await this.prisma.death.findUnique({
          where: { animalId: dto.animalId },
        });
        if (retry && (!dto.id || retry.id === dto.id)) {
          return retry;
        }
        throw new ConflictException('Este animal ya tiene un registro de muerte');
      }
      throw error;
    }
  }
}
