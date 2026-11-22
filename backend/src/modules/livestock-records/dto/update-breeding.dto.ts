import { UpdateActivityFieldsDto } from './update-activity-fields.dto';
import { BreedingType } from '../../../generated/prisma/enums';
import { IsDateString, IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';

export class UpdateBreedingDto extends UpdateActivityFieldsDto {
  @IsUUID('4')
  fatherId!: string;

  @IsUUID('4')
  motherId!: string;

  @IsDateString()
  date!: string;

  @IsOptional()
  @IsEnum(BreedingType)
  type?: BreedingType;

  @IsOptional()
  @IsString()
  observation?: string;
}
