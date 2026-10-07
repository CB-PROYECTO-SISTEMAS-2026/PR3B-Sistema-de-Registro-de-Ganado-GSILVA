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

export class WeightingRecordDto {
  @IsUUID('4')
  animalId!: string;

  @IsNumber()
  @Min(0.001)
  weight!: number;
}

export class CreateWeightingDto {
  @IsDateString()
  date!: string;

  @IsOptional()
  @IsString()
  observation?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique((record: WeightingRecordDto) => record.animalId)
  @ValidateNested({ each: true })
  @Type(() => WeightingRecordDto)
  records!: WeightingRecordDto[];
}
