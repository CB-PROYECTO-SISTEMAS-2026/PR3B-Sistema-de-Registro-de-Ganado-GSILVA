import { Transform } from 'class-transformer';
import { IsDateString, IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';
import { ActivityPriority } from '../../../generated/prisma/enums';

export class ActivityFieldsDto {
  /** UUID generado en el cliente (PowerSync). Si viene, se reutiliza en Activity + registro clínico. */
  @IsOptional()
  @IsUUID('4')
  id?: string;

  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsEnum(ActivityPriority)
  priority!: ActivityPriority;

  @IsOptional()
  @IsDateString()
  expirationDate?: string;

  @IsOptional()
  @IsUUID('4')
  responsibleId?: string;
}
