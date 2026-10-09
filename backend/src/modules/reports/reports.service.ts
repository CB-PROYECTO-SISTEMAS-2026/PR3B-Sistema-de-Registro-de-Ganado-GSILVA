import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { UploadedFile } from '../../common/types/uploaded-file.type';
import { CreateReportDto } from './dto/create-report.dto';

const ALLOWED_EXTENSIONS = new Set([
  '.pdf', '.xlsx', '.xls', '.csv', '.doc', '.docx', '.jpg', '.jpeg', '.png',
]);

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) { }

  private async scope(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, userId: true, role: true },
    });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return {
      ownerId: user.role === 'OWNER' ? user.id : user.userId ?? user.id,
      role: user.role,
    };
  }

  async list(userId: string) {
    const { ownerId, role } = await this.scope(userId);
    return this.prisma.report.findMany({
      where: {
        ownerId,
        ...(role === 'OWNER' ? {} : { uploadedById: userId }),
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
    });
  }

  async create(userId: string, dto: CreateReportDto, file?: UploadedFile) {
    if (!file?.buffer?.length) throw new BadRequestException('Selecciona un archivo para subir');
    const extension = file.originalname.match(/\.[^.]+$/)?.[0].toLowerCase() ?? '';
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      throw new BadRequestException('Formato no permitido. Usa PDF, Excel, CSV, Word o imagen.');
    }
    const { ownerId } = await this.scope(userId);
    const title = dto.title?.trim() || file.originalname;
    return this.prisma.report.create({
      data: {
        title,
        description: dto.description?.trim() || null,
        fileName: file.originalname,
        mimeType: file.mimetype || 'application/octet-stream',
        fileSize: file.size,
        fileData: new Uint8Array(file.buffer),
        ownerId,
        uploadedById: userId,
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
    });
  }

  async getFile(userId: string, id: string) {
    const { ownerId, role } = await this.scope(userId);
    const report = await this.prisma.report.findFirst({
      where: {
        id,
        ownerId,
        ...(role === 'OWNER' ? {} : { uploadedById: userId }),
      },
    });
    if (!report) throw new NotFoundException('Reporte no encontrado');
    return report;
  }

  async remove(userId: string, id: string) {
    const { ownerId, role } = await this.scope(userId);
    const report = await this.prisma.report.findFirst({
      where: { id, ownerId },
      select: { id: true, uploadedById: true },
    });
    if (!report) throw new NotFoundException('Reporte no encontrado');
    if (role !== 'OWNER' && report.uploadedById !== userId) {
      throw new ForbiddenException('Solo puedes eliminar tus propios reportes');
    }
    await this.prisma.report.delete({ where: { id } });
    return { message: 'Reporte eliminado correctamente' };
  }
}
