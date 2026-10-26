import { ActivityFieldsDto } from './activity-fields.dto';
import { IsDateString, IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PregnancyLossType } from '../../../generated/prisma/enums';

export class CreatePregnancyLossDto extends ActivityFieldsDto {
  @IsUUID('4')
  breedingId!: string;

  @IsDateString()
  date!: string;

  @IsEnum(PregnancyLossType)
  type!: PregnancyLossType;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  probableCause?: string;

  @IsOptional()
  @IsString()
  observation?: string;
}
