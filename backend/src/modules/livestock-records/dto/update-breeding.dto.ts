import { IsDateString, IsOptional, IsString, IsUUID } from 'class-validator';

export class UpdateBreedingDto {
  @IsUUID('4')
  fatherId!: string;

  @IsUUID('4')
  motherId!: string;

  @IsDateString()
  date!: string;

  @IsOptional()
  @IsString()
  observation?: string;
}
