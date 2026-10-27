import { UpdateActivityFieldsDto } from './update-activity-fields.dto';
import { IsDateString, IsOptional, IsString, IsUUID } from 'class-validator';

export class UpdateBreedingDto extends UpdateActivityFieldsDto {
  @IsUUID('4')
  fatherId!: string;

  @IsUUID('4')
  motherId!: string;

  @IsDateString()
  date!: string;

  @IsOptional()
  @IsString()
  observation?: string;
}
