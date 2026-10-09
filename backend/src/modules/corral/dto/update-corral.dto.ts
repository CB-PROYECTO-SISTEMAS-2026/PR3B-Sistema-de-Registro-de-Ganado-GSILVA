import { IsEnum, IsInt, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';
import { Status } from '../../../generated/prisma/enums';

export class UpdateCorralDto {
    @IsOptional()
    @IsString()
    @MinLength(1)
    name?: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    size?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    capacity?: number;

    @IsOptional()
    @IsEnum(Status)
    status?: Status;
}
