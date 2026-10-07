import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { LivestockRecordsService } from './livestock-records.service';
import {
  BreedingController,
  VaccinationController,
  WeightingController,
} from './livestock-records.controller';

@Module({
  imports: [AuthModule],
  controllers: [VaccinationController, WeightingController, BreedingController],
  providers: [LivestockRecordsService],
})
export class LivestockRecordsModule {}
