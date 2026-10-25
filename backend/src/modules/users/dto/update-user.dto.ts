import { IsEmail, IsEnum, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { UserRole, Status } from '../../../generated/prisma/enums';

export class UpdateUserDto {
  @IsOptional() @IsString() @MinLength(2) @Matches(/^[\p{L}]+(?:[ '\u2019-][\p{L}]+)*$/u, { message: 'El nombre solo puede contener letras, espacios, guiones y apóstrofes' }) firstName?: string;
  @IsOptional() @IsString() @Matches(/^[\p{L}]+(?:[ '\u2019-][\p{L}]+)*$/u, { message: 'El segundo nombre solo puede contener letras, espacios, guiones y apóstrofes' }) secondName?: string;
  @IsOptional() @IsString() @MinLength(2) @Matches(/^[\p{L}]+(?:[ '\u2019-][\p{L}]+)*$/u, { message: 'El apellido solo puede contener letras, espacios, guiones y apóstrofes' }) lastName?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsEnum(UserRole) role?: UserRole;
  @IsOptional() @IsEnum(Status) status?: Status;
  @IsOptional() @IsString() customRoleId?: string;
}
