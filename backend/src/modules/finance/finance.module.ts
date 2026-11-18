import { Module } from '@nestjs/common';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { AuthModule } from '../auth/auth.module';
import { FinanceController } from './finance.controller';
import { FinanceService } from './finance.service';

@Module({
    imports: [AuthModule],
    controllers: [FinanceController],
    providers: [FinanceService, PermissionsGuard],
})
export class FinanceModule { }