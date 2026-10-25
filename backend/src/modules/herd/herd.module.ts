import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BillingModule } from '../billing/billing.module';
import { AnimalImportController } from './animal-import.controller';
import { AnimalImportService } from './animal-import.service';
import { AnimalController } from './animal.controller';
import { AnimalService } from './animal.service';
import { DeathController } from './death.controller';
import { DeathService } from './death.service';

@Module({
  imports: [AuthModule, BillingModule],
  controllers: [AnimalController, AnimalImportController, DeathController],
  providers: [AnimalService, AnimalImportService, DeathService],
})
export class HerdModule {}
