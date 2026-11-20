import { IsString, IsEnum, IsOptional, Matches, MaxLength } from 'class-validator';
import { NoveltyType } from '../../../generated/prisma/enums';

export class UpdateNoveltyDto {
    @IsOptional()
    @IsString()
    @MaxLength(200)
    @Matches(/^[\p{L}\p{N}\s.,;:¿?¡!-]*$/u, {
        message: 'El título solo puede contener letras, números y puntuación básica',
    })
    title?: string;

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    @Matches(/^[\p{L}\p{N}\s.,;:¿?¡!-]*$/u, {
        message: 'La descripción solo puede contener letras, números y puntuación básica',
    })
    description?: string;

    @IsOptional()
    @IsEnum(NoveltyType)
    type?: NoveltyType;

    @IsOptional()
    @IsString()
    @MaxLength(200)
    @Matches(/^[\p{L}\p{N}\s.,;:¿?¡!-]*$/u, {
        message: 'La ubicación solo puede contener letras, números y puntuación básica',
    })
    location?: string;
}
