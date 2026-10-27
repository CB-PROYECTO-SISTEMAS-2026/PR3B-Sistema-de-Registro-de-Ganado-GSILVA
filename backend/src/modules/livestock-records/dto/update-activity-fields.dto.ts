import { IsDateString, IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';
import { ActivityPriority } from '../../../generated/prisma/enums';
export class UpdateActivityFieldsDto {
  @IsOptional() @IsString() @IsNotEmpty() title?: string;
  @IsOptional() @IsString() description?: string | null;
  @IsOptional() @IsEnum(ActivityPriority) priority?: ActivityPriority;
  @IsOptional() @IsDateString() expirationDate?: string | null;
  @IsOptional() @IsUUID('4') responsibleId?: string | null;
}
