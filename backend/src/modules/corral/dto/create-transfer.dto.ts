import { Type } from 'class-transformer';
import {
    ArrayMinSize,
    IsArray,
    IsDateString,
    IsOptional,
    IsString,
    IsUUID,
    MaxLength,
    ValidateNested,
} from 'class-validator';

export class CreateTransferDetailDto {
    @IsOptional()
    @IsUUID()
    id?: string;

    @IsUUID()
    animalId!: string;
}

export class CreateTransferDto {
    @IsOptional()
    @IsUUID()
    id?: string;

    /** `null` o ausente: el traslado quita la asignación de corral. */
    @IsOptional()
    @IsUUID()
    corralToId?: string | null;

    @IsOptional()
    @IsDateString()
    date?: string;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    observation?: string;

    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => CreateTransferDetailDto)
    details!: CreateTransferDetailDto[];
}
