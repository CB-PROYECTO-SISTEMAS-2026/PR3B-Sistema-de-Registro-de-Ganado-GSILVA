import { Transform } from 'class-transformer';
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
import { IsNotFutureDate } from '../../../common/validators/not-future-date';

export class CreateAnimalDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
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
  @IsDateString({ strict: true })
  @IsNotFutureDate({ message: 'La fecha de nacimiento no puede ser posterior a hoy' })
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
