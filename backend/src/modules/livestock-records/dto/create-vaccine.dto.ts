import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateVaccineDto {
  @IsString()
  @MaxLength(80)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  lot?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  dose?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  administrationRoute?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;
}
