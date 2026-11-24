import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import {
  AnimalGender,
  PregnancyCheckMethod,
  PregnancyDiagnosis,
  PregnancyLossType,
} from '../../../generated/prisma/enums';

export class UpdateCalfRecordDto {
  @IsOptional()
  @IsUUID('4')
  id?: string;

  @IsString()
  @MaxLength(50)
  tag!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string;

  @IsEnum(AnimalGender)
  gender!: AnimalGender;
}

export class UpdateCalvingDto {
  @IsDateString()
  date!: string;

  @IsOptional()
  @IsString()
  observation?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique((calf: UpdateCalfRecordDto) => calf.tag.trim().toLocaleUpperCase())
  @ValidateNested({ each: true })
  @Type(() => UpdateCalfRecordDto)
  calves?: UpdateCalfRecordDto[];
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
