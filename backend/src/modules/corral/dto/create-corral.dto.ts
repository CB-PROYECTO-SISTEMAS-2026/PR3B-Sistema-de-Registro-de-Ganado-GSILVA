import { Transform, Type } from 'class-transformer';
import { IsInt, IsNumber, IsOptional, IsString, IsUUID, Matches, Max, Min, MinLength } from 'class-validator';

export class CreateCorralDto {
    @IsOptional()
    @IsUUID()
    id?: string;

    @IsString()
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @MinLength(1, { message: 'El nombre del corral es obligatorio' })
    @Matches(/^[\p{L}\p{N} -]+$/u, {
        message: 'El nombre del corral solo puede contener letras, números, espacios y guiones',
    })
    name!: string;

    @Type(() => Number)
    @IsNumber(
        { maxDecimalPlaces: 2 },
        { message: 'El tamaño admite máximo 2 decimales' },
    )
    @Min(0)
    @Max(100, { message: 'El tamaño no puede superar 100 hectáreas' })
    size!: number;

    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(1000, { message: 'La capacidad no puede superar 1000 animales' })
    capacity!: number;
}
