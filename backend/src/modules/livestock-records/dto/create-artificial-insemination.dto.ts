import { ActivityFieldsDto } from './activity-fields.dto';
import { BreedingType } from '../../../generated/prisma/enums';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class CreateArtificialInseminationDto extends ActivityFieldsDto {
  @IsUUID('4')
  fatherId!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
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
