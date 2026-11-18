import { ActivityCategory, ActivityPriority } from '../../../generated/prisma/enums';
import { IsArray, IsDateString, IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateActivityDto {
  @IsOptional() @IsUUID() id?: string;
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value) @IsString() @IsNotEmpty() title!: string;
  @IsOptional() @IsString() description?: string;
  @IsEnum(ActivityPriority) priority!: ActivityPriority;
  @IsEnum(ActivityCategory) category!: ActivityCategory;
  @IsOptional() @IsDateString() expirationDate?: string;
  @IsOptional() @IsUUID() responsibleId?: string;
  @IsOptional() @IsUUID() animalId?: string;
  @IsOptional() @IsUUID() corralId?: string;
  @IsOptional() @IsArray() @IsUUID('4', { each: true }) corralIds?: string[];
}
