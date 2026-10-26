import { ActivityFieldsDto } from './activity-fields.dto';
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
import { AnimalBreed, AnimalCategory, AnimalColor, AnimalGender } from '../../../generated/prisma/enums';

export class CalfRecordDto {
  @IsString()
  @MaxLength(50)
  tag!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string;

  @IsEnum(AnimalGender)
  gender!: AnimalGender;

  @IsOptional()
  @IsEnum(AnimalCategory)
  category?: AnimalCategory;

  @IsOptional()
  @IsEnum(AnimalBreed)
  breed?: AnimalBreed;

  @IsOptional()
  @IsEnum(AnimalColor)
  color?: AnimalColor;

  @IsOptional()
  @IsString()
  observation?: string;
}

export class CreateCalvingDto extends ActivityFieldsDto {
  @IsUUID('4')
  breedingId!: string;

  @IsDateString()
  date!: string;

  @IsOptional()
  @IsUUID('4')
  corralId?: string;

  @IsOptional()
  @IsString()
  observation?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique((calf: CalfRecordDto) => calf.tag.trim().toLocaleUpperCase())
  @ValidateNested({ each: true })
  @Type(() => CalfRecordDto)
  calves!: CalfRecordDto[];
}
