import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles, STAFF_ROLES } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { AnimalService } from './animal.service';
import { CreateAnimalDto } from './dto/create-animal.dto';
import { ListAnimalQueryDto } from './dto/list-animal-query.dto';
import { UpdateAnimalDto } from './dto/update-animal.dto';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('animals')
export class AnimalController {
  constructor(private readonly animalService: AnimalService) {}

  @Post()
  @Roles(...STAFF_ROLES)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateAnimalDto) {
    return this.animalService.create(user.farmId, dto);
  }

  @Get()
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListAnimalQueryDto,
  ) {
    return this.animalService.findAll(user.farmId, query);
  }

  @Get('summary')
  summary(@CurrentUser() user: AuthenticatedUser) {
    return this.animalService.summary(user.farmId);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.animalService.findOne(user.farmId, id);
  }

  @Patch(':id')
  @Roles(...STAFF_ROLES)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateAnimalDto,
  ) {
    return this.animalService.update(user.farmId, id, dto);
  }

  @Delete(':id')
  @Roles(...STAFF_ROLES)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.animalService.remove(user.farmId, id);
  }
}
