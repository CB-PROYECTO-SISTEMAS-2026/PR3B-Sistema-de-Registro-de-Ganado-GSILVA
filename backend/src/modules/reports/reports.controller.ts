import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import type { UploadedFile as UploadedFileType } from '../../common/types/uploaded-file.type';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { CreateReportDto } from './dto/create-report.dto';
import { ReportsService } from './reports.service';

const MAX_REPORT_SIZE_BYTES = 25 * 1024 * 1024;

@Controller('reports')
@UseGuards(JwtAuthGuard)
export class ReportsController {
  constructor(private readonly reports: ReportsService) { }

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.reports.list(user.id);
  }

  @Post()
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_REPORT_SIZE_BYTES } }),
  )
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateReportDto,
    @UploadedFile() file: UploadedFileType,
  ) {
    return this.reports.create(user.id, dto, file);
  }

  @Get(':id/download')
  async download(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Res() response: Response,
  ): Promise<void> {
    const report = await this.reports.getFile(user.id, id);
    response.type(report.mimeType);
    response.attachment(report.fileName);
    response.send(Buffer.from(report.fileData));
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.reports.remove(user.id, id);
  }
}
