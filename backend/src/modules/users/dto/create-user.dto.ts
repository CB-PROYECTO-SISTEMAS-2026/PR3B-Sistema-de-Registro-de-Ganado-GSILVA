import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsOptional, IsString, IsUUID, Matches, MinLength } from 'class-validator';
import { STRONG_PASSWORD_MESSAGE, STRONG_PASSWORD_REGEX } from '../../../common/validators/strong-password';
import {
  ASSIGNABLE_STAFF_ROLES,
  type AssignableStaffRole,
  NAME_REGEX,
  USER_MESSAGES,
} from './user-fields';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateUserDto {
  @Transform(trim) @IsString() @MinLength(2, { message: USER_MESSAGES.firstNameLength }) @Matches(NAME_REGEX, { message: USER_MESSAGES.firstNameLetters }) firstName!: string;
  @IsOptional() @Transform(trim) @IsString() @Matches(NAME_REGEX, { message: USER_MESSAGES.secondNameLetters }) secondName?: string;
  @Transform(trim) @IsString() @MinLength(2, { message: USER_MESSAGES.lastNameLength }) @Matches(NAME_REGEX, { message: USER_MESSAGES.lastNameLetters }) lastName!: string;
  @Transform(trim) @IsEmail({}, { message: USER_MESSAGES.email }) email!: string;
  @IsString() @MinLength(8, { message: USER_MESSAGES.passwordLength }) @Matches(STRONG_PASSWORD_REGEX, { message: STRONG_PASSWORD_MESSAGE }) password!: string;
  @IsIn(ASSIGNABLE_STAFF_ROLES, { message: USER_MESSAGES.role }) role!: AssignableStaffRole;
  @IsOptional() @IsUUID() customRoleId?: string;
}
