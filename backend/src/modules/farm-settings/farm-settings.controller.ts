import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OwnerGuard } from '../../common/guards/owner.guard';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { CatalogVaccineDto } from './dto/catalog-vaccine.dto';
import { UpdateFarmSettingsDto } from './dto/update-farm-settings.dto';
import { FarmSettingsService } from './farm-settings.service';

@Controller('farm-settings')
@UseGuards(JwtAuthGuard)
export class FarmSettingsController {
  constructor(private readonly service: FarmSettingsService) {}

  @Get()
  get(@CurrentUser() user: AuthenticatedUser) {
    return this.service.get(user.farmId);
  }

  @Patch()
  @UseGuards(OwnerGuard)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateFarmSettingsDto,
  ) {
    return this.service.update(user.farmId, dto);
  }

  @Get('vaccines')
  @UseGuards(OwnerGuard)
  vaccines(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listVaccines(user.farmId);
  }

  @Post('vaccines')
  @UseGuards(OwnerGuard)
  createVaccine(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CatalogVaccineDto,
  ) {
    return this.service.saveVaccine(user.farmId, dto);
  }

  @Patch('vaccines/:id')
  @UseGuards(OwnerGuard)
  updateVaccine(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CatalogVaccineDto,
  ) {
    return this.service.saveVaccine(user.farmId, dto, id);
  }
}
