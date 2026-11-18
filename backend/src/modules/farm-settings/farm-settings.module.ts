import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { FarmSettingsController } from './farm-settings.controller';
import { FarmSettingsService } from './farm-settings.service';

@Module({
  imports: [AuthModule],
  controllers: [FarmSettingsController],
  providers: [FarmSettingsService],
})
export class FarmSettingsModule {}
