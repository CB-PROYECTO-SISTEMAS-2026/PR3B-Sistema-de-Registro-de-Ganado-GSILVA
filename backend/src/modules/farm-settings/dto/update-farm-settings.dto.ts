import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsString, MaxLength, Min } from 'class-validator';

export class UpdateFarmSettingsDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(100)
  farmName!: string;

  @IsIn(['es-419', 'en'])
  defaultLocale!: string;

  @IsInt()
  @Min(0)
  version!: number;
}
