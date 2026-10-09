import { Module } from '@nestjs/common';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { AuthModule } from '../auth/auth.module';
import { CorralController } from './corral.controller';
import { CorralService } from './corral.service';
import { TransferController } from './transfer.controller';
import { TransferService } from './transfer.service';

@Module({
    imports: [AuthModule],
    controllers: [CorralController, TransferController],
    providers: [CorralService, TransferService, PermissionsGuard],
})
export class CorralModule { }
