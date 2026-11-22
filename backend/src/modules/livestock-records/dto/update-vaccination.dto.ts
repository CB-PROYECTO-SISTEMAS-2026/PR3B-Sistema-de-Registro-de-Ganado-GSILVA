import { UpdateActivityFieldsDto } from './update-activity-fields.dto';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

export class UpdateVaccinationDto extends UpdateActivityFieldsDto {
  @IsDateString()
  date!: string;

  @IsUUID('4')
  vaccineId!: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  animalIds!: string[];

  @IsOptional()
  @IsNumber()
  @Min(0.001)
  doseAmount?: number;

  @IsOptional()
  @IsString()
  observation?: string;

  /** Updates Vaccine.administrationRoute in the farm catalog. */
  @IsOptional()
  @IsString()
  administrationRoute?: string;
}
