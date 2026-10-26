import { UpdateActivityFieldsDto } from './update-activity-fields.dto';
import { IsDateString, IsNumber, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class UpdateVaccinationDto extends UpdateActivityFieldsDto {
  @IsDateString()
  date!: string;

  @IsUUID('4')
  vaccineId!: string;

  @IsOptional()
  @IsNumber()
  @Min(0.001)
  doseAmount?: number;

  @IsOptional()
  @IsString()
  observation?: string;
}
