import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AnimalImportController } from './animal-import.controller';
import { AnimalImportService } from './animal-import.service';
import { AnimalController } from './animal.controller';
import { AnimalService } from './animal.service';

@Module({
  imports: [AuthModule],
  controllers: [AnimalController, AnimalImportController],
  providers: [AnimalService, AnimalImportService],
})
export class HerdModule {}
