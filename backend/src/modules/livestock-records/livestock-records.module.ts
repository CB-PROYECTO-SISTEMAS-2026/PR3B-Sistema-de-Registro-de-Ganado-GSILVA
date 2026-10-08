import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { LivestockRecordsService } from './livestock-records.service';
import {
  BreedingController,
  LivestockAnimalsController,
  VaccinationController,
  WeightingController,
} from './livestock-records.controller';

@Module({
  imports: [AuthModule],
  controllers: [LivestockAnimalsController, VaccinationController, WeightingController, BreedingController],
  providers: [LivestockRecordsService],
})
export class LivestockRecordsModule {}
