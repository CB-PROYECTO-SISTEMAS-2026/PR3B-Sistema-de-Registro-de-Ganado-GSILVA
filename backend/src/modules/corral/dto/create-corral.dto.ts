import { IsInt, IsNumber, IsOptional, IsString, IsUUID, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateCorralDto {
    @IsOptional()
    @IsUUID()
    id?: string;

    @IsString()
    @MinLength(1)
    name!: string;

    @Type(() => Number)
    @IsNumber()
    @Min(0)
    size!: number;

    @Type(() => Number)
    @IsInt()
    @Min(1)
    capacity!: number;
}
