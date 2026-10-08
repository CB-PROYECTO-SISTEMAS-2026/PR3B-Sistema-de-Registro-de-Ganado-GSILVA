import { IsDateString, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class CreateDeathDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsUUID()
  animalId!: string;

  @IsDateString()
  date!: string;

  @IsString()
  @MinLength(1)
  cause!: string;

  @IsOptional()
  @IsString()
  observations?: string;
}
