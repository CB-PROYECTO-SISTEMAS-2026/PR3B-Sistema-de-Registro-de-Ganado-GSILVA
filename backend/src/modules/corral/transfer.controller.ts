import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { PERMISSIONS } from '../../common/permissions/permissions';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { CreateTransferDto } from './dto/create-transfer.dto';
import { TransferService } from './transfer.service';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('transfers')
export class TransferController {
    constructor(private readonly transferService: TransferService) { }

    @Post()
    @RequirePermission(PERMISSIONS.CORRALES_WRITE)
    create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTransferDto) {
        return this.transferService.create(user.id, dto);
    }
}
