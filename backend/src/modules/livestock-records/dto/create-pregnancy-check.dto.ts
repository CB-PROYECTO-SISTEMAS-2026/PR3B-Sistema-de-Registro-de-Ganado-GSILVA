import { ActivityFieldsDto } from './activity-fields.dto';
import { IsDateString, IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { PregnancyCheckMethod, PregnancyDiagnosis } from '../../../generated/prisma/enums';

export class CreatePregnancyCheckDto extends ActivityFieldsDto {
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
