import {
  ArrayUnique,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { PERMISSIONS } from '../../../common/permissions/permissions';
import { Transform } from 'class-transformer';

export class CreateRoleDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2)
  name!: string;
  @IsOptional() @IsString() description?: string;
  @IsArray()
  @ArrayUnique()
  @IsIn(Object.values(PERMISSIONS), { each: true })
  permissions!: string[];
}
