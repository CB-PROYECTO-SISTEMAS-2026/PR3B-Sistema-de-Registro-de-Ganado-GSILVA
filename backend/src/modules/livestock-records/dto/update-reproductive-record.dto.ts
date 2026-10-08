import { IsDateString, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { PregnancyCheckMethod, PregnancyDiagnosis, PregnancyLossType } from '../../../generated/prisma/enums';

export class UpdateCalvingDto {
  @IsDateString()
  date!: string;

  @IsOptional()
  @IsString()
  observation?: string;
}

export class UpdatePregnancyCheckDto {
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

export class UpdatePregnancyLossDto {
  @IsDateString()
  date!: string;

  @IsEnum(PregnancyLossType)
  type!: PregnancyLossType;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  probableCause?: string;

  @IsOptional()
  @IsString()
  observation?: string;
}
