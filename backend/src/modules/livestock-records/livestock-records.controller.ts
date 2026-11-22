import { ActivityFieldsDto } from './dto/activity-fields.dto';
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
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
import { CreateVaccineDto } from './dto/create-vaccine.dto';
import { ListAnimalQueryDto } from '../herd/dto/list-animal-query.dto';
import { CreateVaccinationDto } from './dto/create-vaccination.dto';
import { CreateWeightingDto } from './dto/create-weighting.dto';
import { CreateArtificialInseminationDto } from './dto/create-artificial-insemination.dto';
import { UpdateVaccinationDto } from './dto/update-vaccination.dto';
import { UpdateWeightingDto } from './dto/update-weighting.dto';
import { UpdateBreedingDto } from './dto/update-breeding.dto';
import { CreateCalvingDto } from './dto/create-calving.dto';
import { CreatePregnancyCheckDto } from './dto/create-pregnancy-check.dto';
import { CreatePregnancyLossDto } from './dto/create-pregnancy-loss.dto';
import {
  UpdateCalvingDto,
  UpdatePregnancyCheckDto,
  UpdatePregnancyLossDto,
} from './dto/update-reproductive-record.dto';
import { LivestockRecordsService } from './livestock-records.service';

const XLSX_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024;

@Controller('livestock-records')
@UseGuards(JwtAuthGuard)
export class LivestockAnimalsController {
  constructor(private readonly service: LivestockRecordsService) {}

  @Get('animals')
  listAnimals(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListAnimalQueryDto,
  ) {
    return this.service.listAnimals(user.id, query);
  }
}

@Controller('vaccinations')
@UseGuards(JwtAuthGuard)
export class VaccinationController {
  constructor(private readonly service: LivestockRecordsService) {}

  @Get('vaccines')
  listVaccines(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listVaccines(user.id);
  }

  @Post('vaccines')
  createVaccine(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateVaccineDto,
  ) {
    return this.service.createVaccine(user.id, dto);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateVaccinationDto,
  ) {
    return this.service.createVaccination(user.id, dto);
  }

  @Get(':id/batch')
  getBatch(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.service.getVaccinationBatch(user.id, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateVaccinationDto,
  ) {
    return this.service.updateVaccination(user.id, id, dto);
  }
}

@Controller('breedings')
@UseGuards(JwtAuthGuard)
export class BreedingController {
  constructor(private readonly service: LivestockRecordsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listBreedings(user.id);
  }

  @Post('artificial-insemination')
  createArtificialInsemination(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateArtificialInseminationDto,
  ) {
    return this.service.createArtificialInsemination(user.id, dto);
  }

  @Get(':id/batch')
  getBatch(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.service.getBreedingBatch(user.id, id);
  }

  @Patch(':id/artificial-insemination')
  updateArtificialInsemination(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateBreedingDto,
  ) {
    return this.service.updateArtificialInsemination(user.id, id, dto);
  }
}

@Controller('reproductive-records')
@UseGuards(JwtAuthGuard)
export class ReproductiveRecordsController {
  constructor(private readonly service: LivestockRecordsService) {}

  @Post('calvings')
  createCalving(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCalvingDto) {
    return this.service.createCalving(user.id, dto);
  }

  @Patch('calvings/:id')
  updateCalving(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateCalvingDto) {
    return this.service.updateCalving(user.id, id, dto);
  }

  @Post('pregnancy-checks')
  createPregnancyCheck(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreatePregnancyCheckDto) {
    return this.service.createPregnancyCheck(user.id, dto);
  }

  @Patch('pregnancy-checks/:id')
  updatePregnancyCheck(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdatePregnancyCheckDto) {
    return this.service.updatePregnancyCheck(user.id, id, dto);
  }

  @Post('pregnancy-losses')
  createPregnancyLoss(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreatePregnancyLossDto) {
    return this.service.createPregnancyLoss(user.id, dto);
  }

  @Patch('pregnancy-losses/:id')
  updatePregnancyLoss(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdatePregnancyLossDto) {
    return this.service.updatePregnancyLoss(user.id, id, dto);
  }
}

@Controller('weightings')
@UseGuards(JwtAuthGuard)
export class WeightingController {
  constructor(private readonly service: LivestockRecordsService) {}

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateWeightingDto,
  ) {
    return this.service.createWeighting(user.id, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateWeightingDto,
  ) {
    return this.service.updateWeighting(user.id, id, dto);
  }

  @Get('import/template')
  async downloadTemplate(
    @Res() response: Response,
  ): Promise<void> {
    const buffer = await this.service.buildWeightingTemplate();
    response.set({
      'Content-Type': XLSX_CONTENT_TYPE,
      'Content-Disposition': 'attachment; filename="plantilla-pesajes.xlsx"',
    });
    response.send(buffer);
  }

  @Post('import')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_SIZE_BYTES } }),
  )
  import(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: ActivityFieldsDto,
  ) {
    return this.service.importWeightings(user.id, file, dto);
  }
}
