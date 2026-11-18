import {
    BadRequestException,
    Body,
    Controller,
    Delete,
    Get,
    Param,
    ParseUUIDPipe,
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
import { CreateFinanceCategoryDto } from './dto/create-finance-category.dto';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { FinanceDateRangeDto } from './dto/finance-date-range.dto';
import { ListTransactionsQueryDto } from './dto/list-transactions-query.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { FinanceService } from './finance.service';

const uuidPipe = new ParseUUIDPipe({
    exceptionFactory: () =>
        new BadRequestException('El identificador no tiene un formato válido'),
});

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('finanzas')
export class FinanceController {
    constructor(private readonly financeService: FinanceService) { }

    @Post('movimientos')
    @RequirePermission(PERMISSIONS.FINANZAS_WRITE)
    createTransaction(
        @CurrentUser() user: AuthenticatedUser,
        @Body() dto: CreateTransactionDto,
    ) {
        return this.financeService.createTransaction(user.id, dto);
    }

    @Get('movimientos')
    @RequirePermission(PERMISSIONS.FINANZAS_READ)
    listTransactions(
        @CurrentUser() user: AuthenticatedUser,
        @Query() query: ListTransactionsQueryDto,
    ) {
        return this.financeService.listTransactions(user.id, query);
    }

    @Get('movimientos/:id')
    @RequirePermission(PERMISSIONS.FINANZAS_READ)
    getTransaction(
        @CurrentUser() user: AuthenticatedUser,
        @Param('id', uuidPipe) id: string,
    ) {
        return this.financeService.getTransaction(user.id, id);
    }

    @Patch('movimientos/:id')
    @RequirePermission(PERMISSIONS.FINANZAS_WRITE)
    updateTransaction(
        @CurrentUser() user: AuthenticatedUser,
        @Param('id', uuidPipe) id: string,
        @Body() dto: UpdateTransactionDto,
    ) {
        return this.financeService.updateTransaction(user.id, id, dto);
    }

    @Delete('movimientos/:id')
    @RequirePermission(PERMISSIONS.FINANZAS_DELETE)
    deleteTransaction(
        @CurrentUser() user: AuthenticatedUser,
        @Param('id', uuidPipe) id: string,
    ) {
        return this.financeService.deleteTransaction(user.id, id);
    }

    @Get('resumen')
    @RequirePermission(PERMISSIONS.FINANZAS_READ)
    summary(
        @CurrentUser() user: AuthenticatedUser,
        @Query() query: FinanceDateRangeDto,
    ) {
        return this.financeService.summary(user.id, query);
    }

    @Get('categorias')
    @RequirePermission(PERMISSIONS.FINANZAS_READ)
    categories(@CurrentUser() user: AuthenticatedUser) {
        return this.financeService.categories(user.id);
    }

    @Post('categorias')
    @RequirePermission(PERMISSIONS.FINANZAS_WRITE)
    createCategory(
        @CurrentUser() user: AuthenticatedUser,
        @Body() dto: CreateFinanceCategoryDto,
    ) {
        return this.financeService.createCategory(user.id, dto);
    }
}