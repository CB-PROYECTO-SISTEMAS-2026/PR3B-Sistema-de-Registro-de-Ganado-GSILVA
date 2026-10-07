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
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { CorralService } from './corral.service';
import { CompareCorralesQueryDto } from './dto/compare-corrales-query.dto';
import { CreateCorralDto } from './dto/create-corral.dto';
import { MassMoveAnimalsDto } from './dto/mass-move-animals.dto';
import { UpdateCorralDto } from './dto/update-corral.dto';

@UseGuards(JwtAuthGuard)
@Controller('corrales')
export class CorralController {
    constructor(private readonly corralService: CorralService) { }

    @Post()
    create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCorralDto) {
        return this.corralService.create(user.id, dto);
    }

    @Get('comparar')
    compare(@CurrentUser() user: AuthenticatedUser, @Query() query: CompareCorralesQueryDto) {
        return this.corralService.compare(user.id, query.ids);
    }

    @Post('movimiento-masivo')
    moveAnimals(@CurrentUser() user: AuthenticatedUser, @Body() dto: MassMoveAnimalsDto) {
        return this.corralService.moveAnimals(user.id, dto);
    }

    @Get()
    findAll(@CurrentUser() user: AuthenticatedUser) {
        return this.corralService.findAll(user.id);
    }

    @Get(':id')
    findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
        return this.corralService.findOne(user.id, id);
    }

    @Patch(':id')
    update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateCorralDto) {
        return this.corralService.update(user.id, id, dto);
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
        return this.corralService.remove(user.id, id);
    }
}
