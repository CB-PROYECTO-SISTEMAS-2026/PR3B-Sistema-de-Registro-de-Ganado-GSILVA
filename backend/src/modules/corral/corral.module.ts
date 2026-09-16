import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CorralController } from './corral.controller';
import { CorralService } from './corral.service';

@Module({
    imports: [AuthModule],
    controllers: [CorralController],
    providers: [CorralService],
})
export class CorralModule { }
