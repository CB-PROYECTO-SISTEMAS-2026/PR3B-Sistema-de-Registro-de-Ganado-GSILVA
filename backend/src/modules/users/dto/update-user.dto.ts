import { Transform } from 'class-transformer';
import { IsEmail, IsEnum, IsIn, IsOptional, IsString, IsUUID, Matches, MinLength } from 'class-validator';
import { Status } from '../../../generated/prisma/enums';
import {
  ASSIGNABLE_STAFF_ROLES,
  type AssignableStaffRole,
  NAME_REGEX,
  USER_MESSAGES,
} from './user-fields';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class UpdateUserDto {
  @IsOptional() @Transform(trim) @IsString() @MinLength(2, { message: USER_MESSAGES.firstNameLength }) @Matches(NAME_REGEX, { message: USER_MESSAGES.firstNameLetters }) firstName?: string;
  @IsOptional() @Transform(trim) @IsString() @Matches(NAME_REGEX, { message: USER_MESSAGES.secondNameLetters }) secondName?: string | null;
  @IsOptional() @Transform(trim) @IsString() @MinLength(2, { message: USER_MESSAGES.lastNameLength }) @Matches(NAME_REGEX, { message: USER_MESSAGES.lastNameLetters }) lastName?: string;
  @IsOptional() @Transform(trim) @IsEmail({}, { message: USER_MESSAGES.email }) email?: string;
  @IsOptional() @IsIn(ASSIGNABLE_STAFF_ROLES, { message: USER_MESSAGES.role }) role?: AssignableStaffRole;
  @IsOptional() @IsEnum(Status, { message: USER_MESSAGES.status }) status?: Status;
  @IsOptional() @IsUUID() customRoleId?: string | null;
}
