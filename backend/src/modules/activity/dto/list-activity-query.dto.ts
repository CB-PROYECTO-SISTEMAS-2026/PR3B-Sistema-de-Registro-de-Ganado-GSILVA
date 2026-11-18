import { IsDateString, IsEnum, IsIn, IsOptional } from 'class-validator';
import {
  ActivityCategory,
  ActivityPriority,
} from '../../../generated/prisma/enums';

export class ListActivityQueryDto {
  @IsOptional() @IsEnum(ActivityPriority) priority?: string;
  @IsOptional() @IsEnum(ActivityCategory) category?: string;
  @IsOptional() @IsDateString({ strict: true }) from?: string;
  @IsOptional() @IsDateString({ strict: true }) to?: string;
  @IsOptional() @IsIn(['true', 'false']) mine?: string;
}
