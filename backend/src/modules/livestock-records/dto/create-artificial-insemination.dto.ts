import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class CreateArtificialInseminationDto {
  @IsUUID('4')
  fatherId!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  motherIds!: string[];

  @IsDateString()
  date!: string;

  @IsOptional()
  @IsString()
  observation?: string;
}
