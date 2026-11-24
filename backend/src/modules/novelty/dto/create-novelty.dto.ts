import { IsString, IsEnum, IsOptional, IsUUID, Matches, MaxLength } from 'class-validator';
import { NoveltyType } from '../../../generated/prisma/enums';

export class CreateNoveltyDto {
    @IsOptional()
    @IsUUID()
    id?: string;

    @IsString()
    @MaxLength(200)
    @Matches(/^[\p{L}\p{N}\s.,;:¿?¡!-]*$/u, {
        message: 'El título solo puede contener letras, números y puntuación básica',
    })
    title!: string;

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    @Matches(/^[\p{L}\p{N}\s.,;:¿?¡!-]*$/u, {
        message: 'La descripción solo puede contener letras, números y puntuación básica',
    })
    description?: string;

    @IsEnum(NoveltyType)
    type!: NoveltyType;

    @IsOptional()
    @IsString()
    @MaxLength(200)
    @Matches(/^[\p{L}\p{N}\s.,;:¿?¡!-]*$/u, {
        message: 'La ubicación solo puede contener letras, números y puntuación básica',
    })
    location?: string;
}
