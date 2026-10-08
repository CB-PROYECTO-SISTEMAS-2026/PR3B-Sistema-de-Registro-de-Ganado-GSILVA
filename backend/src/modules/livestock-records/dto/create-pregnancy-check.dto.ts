import { IsDateString, IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { PregnancyCheckMethod, PregnancyDiagnosis } from '../../../generated/prisma/enums';

export class CreatePregnancyCheckDto {
  @IsUUID('4')
  breedingId!: string;

  @IsDateString()
  date!: string;

  @IsEnum(PregnancyCheckMethod)
  method!: PregnancyCheckMethod;

  @IsEnum(PregnancyDiagnosis)
  diagnosis!: PregnancyDiagnosis;

  @IsOptional()
  @IsString()
  observation?: string;
}
