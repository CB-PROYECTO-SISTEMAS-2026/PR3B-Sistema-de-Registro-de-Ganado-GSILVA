import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import {
  AnimalBreed,
  AnimalCategory,
  AnimalStatus,
} from '../../../generated/prisma/enums';

export class ListAnimalQueryDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum(AnimalCategory)
  category?: AnimalCategory;

  @IsOptional()
  @IsEnum(AnimalBreed)
  breed?: AnimalBreed;

  @IsOptional()
  @IsEnum(AnimalStatus)
  status?: AnimalStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 10;
}
