import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
} from 'class-validator';
import {
  AnimalBreed,
  AnimalCategory,
  AnimalColor,
  AnimalGender,
  AnimalStatus,
} from '../../../generated/prisma/enums';

export class CreateAnimalDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsString()
  @MinLength(1)
  tag!: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsEnum(AnimalGender)
  gender!: AnimalGender;

  @IsOptional()
  @IsEnum(AnimalColor)
  color?: AnimalColor;

  @IsOptional()
  @IsEnum(AnimalCategory)
  category?: AnimalCategory;

  @IsOptional()
  @IsEnum(AnimalBreed)
  breed?: AnimalBreed;

  @IsOptional()
  @IsDateString()
  birthDate?: string;

  @IsOptional()
  @IsString()
  observation?: string;

  @IsOptional()
  @IsEnum(AnimalStatus)
  status?: AnimalStatus;

  @IsOptional()
  @IsUUID()
  currentCorralId?: string;
}
