import { Module } from '@nestjs/common';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { AuthModule } from '../auth/auth.module';
import { CorralController } from './corral.controller';
import { CorralService } from './corral.service';

@Module({
    imports: [AuthModule],
    controllers: [CorralController],
    providers: [CorralService, PermissionsGuard],
})
export class CorralModule { }
