import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { CreateReportDto } from './dto/create-report.dto';
import { ReportsService } from './reports.service';
import { AnalyticsService } from './analytics.service';
import { AnalyticsQueryDto } from './dto/analytics-query.dto';
import { OwnerGuard } from '../../common/guards/owner.guard';

const MAX_REPORT_SIZE_BYTES = 25 * 1024 * 1024;

@Controller('reports')
@UseGuards(JwtAuthGuard)
export class ReportsController {
  constructor(private readonly reports: ReportsService, private readonly analytics: AnalyticsService) {}

  @Get('analytics')
  @UseGuards(OwnerGuard)
  analyze(@CurrentUser() user: AuthenticatedUser, @Query() query: AnalyticsQueryDto) {
    return this.analytics.generate(user.id, query);
  }

  @Get('analytics/export')
  @UseGuards(OwnerGuard)
  async export(@CurrentUser() user: AuthenticatedUser, @Query() query: AnalyticsQueryDto, @Res() response: Response) {
    const file = await this.analytics.export(user.id, query);
    response.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    response.attachment(file.fileName);
    response.send(file.buffer);
  }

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
    @UploadedFile() file: Express.Multer.File,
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
