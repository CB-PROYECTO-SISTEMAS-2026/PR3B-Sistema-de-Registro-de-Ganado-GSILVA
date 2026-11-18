import { Transform, Type } from 'class-transformer';
import { IsEnum, IsInt, IsNumber, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';
import { Status } from '../../../generated/prisma/enums';

export class UpdateCorralDto {
    @IsOptional()
    @IsString()
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @MinLength(1, { message: 'El nombre del corral es obligatorio' })
    name?: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber(
        { maxDecimalPlaces: 2 },
        { message: 'El tamaño admite máximo 2 decimales' },
    )
    @Min(0)
    @Max(100, { message: 'El tamaño no puede superar 100 hectáreas' })
    size?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(1000, { message: 'La capacidad no puede superar 1000 animales' })
    capacity?: number;

    @IsOptional()
    @IsEnum(Status)
    status?: Status;
}
