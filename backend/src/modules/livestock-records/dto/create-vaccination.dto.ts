import { ActivityFieldsDto } from './activity-fields.dto';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class VaccinationAnimalRecordDto {
  @IsUUID('4')
  animalId!: string;

  @IsOptional()
  @IsNumber()
  @Min(0.001)
  doseAmount?: number;
}

export class CreateVaccinationDto extends ActivityFieldsDto {
  /** Formato actual: dosis por animal. */
  @ValidateIf((dto: CreateVaccinationDto) => !dto.animalIds?.length)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique((record: VaccinationAnimalRecordDto) => record.animalId)
  @ValidateNested({ each: true })
  @Type(() => VaccinationAnimalRecordDto)
  records?: VaccinationAnimalRecordDto[];

  /** Compat: clientes / colas PowerSync anteriores. */
  @ValidateIf((dto: CreateVaccinationDto) => !dto.records?.length)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  animalIds?: string[];

  @IsUUID('4')
  vaccineId!: string;

  @IsDateString()
  date!: string;

  @IsOptional()
  @IsNumber()
  @Min(0.001)
  doseAmount?: number;

  @IsOptional()
  @IsString()
  observation?: string;
}
