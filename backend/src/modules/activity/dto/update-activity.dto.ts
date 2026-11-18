import { ActivityCategory, ActivityPriority, ActivityStatus } from '../../../generated/prisma/enums';
import { IsArray, IsDateString, IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';

export class UpdateActivityDto {
  @IsOptional() @IsString() completionObservation?: string;
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsEnum(ActivityPriority) priority?: ActivityPriority;
  @IsOptional() @IsEnum(ActivityCategory) category?: ActivityCategory;
  @IsOptional() @IsEnum(ActivityStatus) status?: ActivityStatus;
  @IsOptional() @IsDateString() expirationDate?: string;
  @IsOptional() @IsUUID() responsibleId?: string;
  @IsOptional() @IsUUID() animalId?: string;
  @IsOptional() @IsUUID() corralId?: string;
  @IsOptional() @IsArray() @IsUUID('4', { each: true }) corralIds?: string[];
}
