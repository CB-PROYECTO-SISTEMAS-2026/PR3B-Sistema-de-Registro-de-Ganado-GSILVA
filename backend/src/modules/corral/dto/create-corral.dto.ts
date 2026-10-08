import { IsNumber, IsOptional, IsString, IsUUID, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateCorralDto {
    @IsOptional()
    @IsUUID()
    id?: string;

    @IsString()
    @MinLength(1)
    nombre!: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    hectareas?: number;

    @Type(() => Number)
    @IsNumber()
    @Min(1)
    capacidadMaxima!: number;
}
