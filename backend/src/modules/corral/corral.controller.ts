import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    Patch,
    Post,
    Query,
    UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { PERMISSIONS } from '../../common/permissions/permissions';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { CorralService } from './corral.service';
import { CompareCorralesQueryDto } from './dto/compare-corrales-query.dto';
import { CreateCorralDto } from './dto/create-corral.dto';
import { MassMoveAnimalsDto } from './dto/mass-move-animals.dto';
import { AssignAnimalsDto } from './dto/assign-animals.dto';
import { ListUnassignedAnimalsQueryDto } from './dto/list-unassigned-animals-query.dto';
import { UpdateCorralDto } from './dto/update-corral.dto';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('corrales')
export class CorralController {
    constructor(private readonly corralService: CorralService) { }

    @Post()
    @RequirePermission(PERMISSIONS.CORRALES_WRITE)
    create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCorralDto) {
        return this.corralService.create(user.id, dto);
    }

    @Get('comparar')
    @RequirePermission(PERMISSIONS.CORRALES_READ)
    compare(@CurrentUser() user: AuthenticatedUser, @Query() query: CompareCorralesQueryDto) {
        return this.corralService.compare(user.id, query.ids);
    }

    @Get('animales-sin-asignar')
    @RequirePermission(PERMISSIONS.CORRALES_READ)
    findUnassignedAnimals(@CurrentUser() user: AuthenticatedUser, @Query() query: ListUnassignedAnimalsQueryDto) {
        return this.corralService.findUnassignedAnimals(user.id, query);
    }

    @Post('movimiento-masivo')
    @RequirePermission(PERMISSIONS.CORRALES_WRITE)
    moveAnimals(@CurrentUser() user: AuthenticatedUser, @Body() dto: MassMoveAnimalsDto) {
        return this.corralService.moveAnimals(user.id, dto);
    }

    @Post('asignar-animales')
    @RequirePermission(PERMISSIONS.CORRALES_WRITE)
    assignAnimals(@CurrentUser() user: AuthenticatedUser, @Body() dto: AssignAnimalsDto) {
        return this.corralService.assignAnimals(user.id, dto);
    }

    @Get()
    @RequirePermission(PERMISSIONS.CORRALES_READ)
    findAll(@CurrentUser() user: AuthenticatedUser) {
        return this.corralService.findAll(user.id);
    }

    @Get(':id')
    @RequirePermission(PERMISSIONS.CORRALES_READ)
    findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
        return this.corralService.findOne(user.id, id);
    }

    @Patch(':id')
    @RequirePermission(PERMISSIONS.CORRALES_WRITE)
    update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateCorralDto) {
        return this.corralService.update(user.id, id, dto);
    }

    @Delete(':id')
    @RequirePermission(PERMISSIONS.CORRALES_DELETE)
    @HttpCode(HttpStatus.NO_CONTENT)
    remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
        return this.corralService.remove(user.id, id);
    }
}
