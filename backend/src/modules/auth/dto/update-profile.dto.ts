import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const NAME_REGEX = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$/;
const NAME_MESSAGE = 'Solo se permiten letras';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class UpdateProfileDto {
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  @Matches(NAME_REGEX, { message: NAME_MESSAGE })
  firstName!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(50)
  @Matches(NAME_REGEX, { message: NAME_MESSAGE })
  secondName?: string;

  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  @Matches(NAME_REGEX, { message: NAME_MESSAGE })
  lastName!: string;

  @Transform(trim)
  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  currentPassword?: string;
}
