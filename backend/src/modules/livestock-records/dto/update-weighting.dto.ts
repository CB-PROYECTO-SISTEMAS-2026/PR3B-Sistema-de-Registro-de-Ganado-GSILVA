import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';

export class UpdatedWeightingRecordDto {
  @IsUUID('4')
  animalId!: string;

  @IsNumber()
  @Min(0.001)
  weight!: number;
}

export class UpdateWeightingDto {
  @IsDateString()
  date!: string;

  @IsOptional()
  @IsString()
  observation?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique((record: UpdatedWeightingRecordDto) => record.animalId)
  @ValidateNested({ each: true })
  @Type(() => UpdatedWeightingRecordDto)
  records!: UpdatedWeightingRecordDto[];
}
