import { IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateCorralDto {
    @IsOptional()
    @IsString()
    @MinLength(1)
    nombre?: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    hectareas?: number;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(1)
    capacidadMaxima?: number;
}
