import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsUUID, Min } from 'class-validator';
import {
    AnimalCategory,
    AnimalGender,
} from '../../../generated/prisma/enums';

export class MassMoveAnimalsDto {
    @IsUUID()
    corralOrigen!: string;

    @IsUUID()
    corralDestino!: string;

    @IsOptional()
    @IsEnum(AnimalGender)
    sexo?: AnimalGender;

    @IsOptional()
    @IsEnum(AnimalCategory)
    categoria?: AnimalCategory;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    edadMinima?: number = 0;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    edadMaxima?: number;

    @IsOptional()
    @Type(() => Boolean)
    preview?: boolean;
}
