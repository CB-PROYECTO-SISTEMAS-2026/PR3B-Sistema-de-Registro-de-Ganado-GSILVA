import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { CatalogVaccineDto } from './dto/catalog-vaccine.dto';
import { UpdateFarmSettingsDto } from './dto/update-farm-settings.dto';

const catalogSelect = {
  id: true,
  name: true,
  lot: true,
  dose: true,
  administrationRoute: true,
  description: true,
  obligatory: true,
  status: true,
} as const;

@Injectable()
export class FarmSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(ownerId: string) {
    return (
      (await this.prisma.farmSettings.findUnique({ where: { ownerId } })) ?? {
        farmName: '',
        defaultLocale: 'es-419',
        version: 0,
      }
    );
  }

  async update(ownerId: string, dto: UpdateFarmSettingsDto) {
    const data = { farmName: dto.farmName, defaultLocale: dto.defaultLocale };
    try {
      return await this.prisma.$transaction(async (tx) => {
        if (dto.version === 0) {
          return tx.farmSettings.create({ data: { ownerId, ...data } });
        }
        const updated = await tx.farmSettings.updateMany({
          where: { ownerId, version: dto.version },
          data: { ...data, version: { increment: 1 } },
        });
        if (updated.count !== 1)
          throw new ConflictException('FARM_SETTINGS_CHANGED');
        return tx.farmSettings.findUniqueOrThrow({ where: { ownerId } });
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002')
        throw new ConflictException('FARM_SETTINGS_CHANGED');
      throw error;
    }
  }

  listVaccines(ownerId: string) {
    return this.prisma.vaccine.findMany({
      where: { userId: ownerId },
      select: catalogSelect,
      orderBy: [{ status: 'asc' }, { name: 'asc' }],
    });
  }

  async saveVaccine(ownerId: string, dto: CatalogVaccineDto, id?: string) {
    const data = {
      name: dto.name,
      lot: dto.lot || null,
      dose: dto.dose || null,
      administrationRoute: dto.administrationRoute || null,
      description: dto.description || null,
      obligatory: dto.obligatory,
      status: dto.status ?? 'ACTIVE',
    };
    try {
      if (!id)
        return await this.prisma.vaccine.create({
          data: { ...data, userId: ownerId },
          select: catalogSelect,
        });
      // The owner condition remains part of the write, including concurrent requests.
      const updated = await this.prisma.vaccine.updateMany({
        where: { id, userId: ownerId },
        data,
      });
      if (updated.count !== 1) throw new NotFoundException('VACCINE_NOT_FOUND');
      return this.prisma.vaccine.findFirstOrThrow({
        where: { id, userId: ownerId },
        select: catalogSelect,
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002')
        throw new ConflictException('VACCINE_NAME_EXISTS');
      throw error;
    }
  }
}
