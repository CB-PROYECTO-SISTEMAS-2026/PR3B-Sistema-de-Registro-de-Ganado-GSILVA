import { ActivityFieldsDto } from './activity-fields.dto';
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
} from 'class-validator';

export class CreateVaccinationDto extends ActivityFieldsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  animalIds!: string[];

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
