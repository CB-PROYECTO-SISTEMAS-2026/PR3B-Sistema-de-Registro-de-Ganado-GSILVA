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
import { NoveltyService } from './novelty.service';
import { CreateNoveltyDto } from './dto/create-novelty.dto';
import { UpdateNoveltyDto } from './dto/update-novelty.dto';
import { ListNoveltyQueryDto } from './dto/list-novelty-query.dto';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('novedades')
export class NoveltyController {
    constructor(private readonly noveltyService: NoveltyService) { }

    @Post()
    @RequirePermission(PERMISSIONS.NOVEDADES_WRITE)
    create(
        @CurrentUser() user: AuthenticatedUser,
        @Body() dto: CreateNoveltyDto,
    ) {
        return this.noveltyService.create(user.id, dto);
    }

    @Get()
    @RequirePermission(PERMISSIONS.NOVEDADES_READ)
    findAll(
        @CurrentUser() user: AuthenticatedUser,
        @Query() query: ListNoveltyQueryDto,
    ) {
        return this.noveltyService.findAll(user.id, query);
    }

    @Get(':id')
    @RequirePermission(PERMISSIONS.NOVEDADES_READ)
    findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
        return this.noveltyService.findOne(user.id, id);
    }

    @Patch(':id')
    @RequirePermission(PERMISSIONS.NOVEDADES_WRITE)
    update(
        @CurrentUser() user: AuthenticatedUser,
        @Param('id') id: string,
        @Body() dto: UpdateNoveltyDto,
    ) {
        return this.noveltyService.update(user.id, id, dto);
    }

    @Delete(':id')
    @RequirePermission(PERMISSIONS.NOVEDADES_DELETE)
    @HttpCode(HttpStatus.NO_CONTENT)
    remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
        return this.noveltyService.remove(user.id, id);
    }
}
