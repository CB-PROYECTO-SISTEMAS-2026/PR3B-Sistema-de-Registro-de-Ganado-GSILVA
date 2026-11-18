import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import {
  STRONG_PASSWORD_MESSAGE,
  STRONG_PASSWORD_REGEX,
} from '../../../common/validators/strong-password';
import { NAME_REGEX, USER_MESSAGES } from '../../users/dto/user-fields';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class SignupDto {
  @IsString()
  @MinLength(2)
  @Transform(trim)
  @Matches(NAME_REGEX, { message: USER_MESSAGES.firstNameLetters })
  firstName!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Matches(NAME_REGEX, { message: USER_MESSAGES.secondNameLetters })
  secondName?: string;

  @IsString()
  @MinLength(2)
  @Transform(trim)
  @Matches(NAME_REGEX, { message: USER_MESSAGES.lastNameLetters })
  lastName!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  @Matches(STRONG_PASSWORD_REGEX, { message: STRONG_PASSWORD_MESSAGE })
  password!: string;
}
