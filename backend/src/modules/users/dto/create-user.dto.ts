import { IsEmail, IsEnum, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { UserRole } from '../../../generated/prisma/enums';
import { STRONG_PASSWORD_MESSAGE, STRONG_PASSWORD_REGEX } from '../../../common/validators/strong-password';

export class CreateUserDto {
  @IsString() @MinLength(2) @Matches(/^[\p{L}]+(?:[ '\u2019-][\p{L}]+)*$/u, { message: 'El nombre solo puede contener letras, espacios, guiones y apóstrofes' }) firstName!: string;
  @IsOptional() @IsString() @Matches(/^[\p{L}]+(?:[ '\u2019-][\p{L}]+)*$/u, { message: 'El segundo nombre solo puede contener letras, espacios, guiones y apóstrofes' }) secondName?: string;
  @IsString() @MinLength(2) @Matches(/^[\p{L}]+(?:[ '\u2019-][\p{L}]+)*$/u, { message: 'El apellido solo puede contener letras, espacios, guiones y apóstrofes' }) lastName!: string;
  @IsEmail() email!: string;
  @IsString() @MinLength(8) @Matches(STRONG_PASSWORD_REGEX, { message: STRONG_PASSWORD_MESSAGE }) password!: string;
  @IsEnum(UserRole) role!: UserRole;
  @IsOptional() @IsString() customRoleId?: string;
}
