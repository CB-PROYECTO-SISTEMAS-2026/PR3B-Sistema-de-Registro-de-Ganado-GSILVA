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
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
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
    create(@Body() dto: CreateCorralDto) {
        return this.corralService.create(dto);
    }

    @Get('comparar')
    compare(@Query() query: CompareCorralesQueryDto) {
        return this.corralService.compare(query.ids);
    }

    @Post('movimiento-masivo')
    moveAnimals(@Body() dto: MassMoveAnimalsDto) {
        return this.corralService.moveAnimals(dto);
    }

    @Get()
    findAll() {
        return this.corralService.findAll();
    }

    @Get(':id')
    findOne(@Param('id') id: string) {
        return this.corralService.findOne(id);
    }

    @Patch(':id')
    update(@Param('id') id: string, @Body() dto: UpdateCorralDto) {
        return this.corralService.update(id, dto);
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    remove(@Param('id') id: string) {
        return this.corralService.remove(id);
    }
}
