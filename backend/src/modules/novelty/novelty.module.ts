import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { NoveltyService } from './novelty.service';
import { NoveltyController } from './novelty.controller';
import { PermissionsGuard } from '../../common/guards/permissions.guard';

@Module({
    imports: [AuthModule],
    controllers: [NoveltyController],
    providers: [NoveltyService, PermissionsGuard],
})
export class NoveltyModule { }
