import {
  Controller,
  Get,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles, STAFF_ROLES } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { AnimalImportService } from './animal-import.service';

const XLSX_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024;

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...STAFF_ROLES)
@Controller('animals/import')
export class AnimalImportController {
  constructor(private readonly animalImportService: AnimalImportService) {}

  @Get('template')
  async downloadTemplate(
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
  ): Promise<void> {
    const buffer = await this.animalImportService.buildCreateTemplate(
      user.farmId,
    );
    res.set({
      'Content-Type': XLSX_CONTENT_TYPE,
      'Content-Disposition':
        'attachment; filename="plantilla-carga-animales.xlsx"',
    });
    res.send(buffer);
  }

  @Post()
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_SIZE_BYTES } }),
  )
  import(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.animalImportService.importCreate(user.farmId, file);
  }
}
