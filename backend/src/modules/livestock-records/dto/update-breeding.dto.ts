import { UpdateActivityFieldsDto } from './update-activity-fields.dto';
import { BreedingType } from '../../../generated/prisma/enums';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class UpdateBreedingDto extends UpdateActivityFieldsDto {
  @IsUUID('4')
  fatherId!: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  motherIds!: string[];

  @IsDateString()
  date!: string;

  @IsOptional()
  @IsEnum(BreedingType)
  type?: BreedingType;

  @IsOptional()
  @IsString()
  observation?: string;
}
