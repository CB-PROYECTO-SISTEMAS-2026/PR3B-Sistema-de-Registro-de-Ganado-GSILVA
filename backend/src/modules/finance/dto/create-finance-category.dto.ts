import { Transform } from 'class-transformer';
import { FinanceType } from '../../../generated/prisma/enums';
import { IsEnum, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateFinanceCategoryDto {
    @IsEnum(FinanceType, { message: 'El tipo debe ser INGRESO o GASTO' })
    type!: FinanceType;

    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @IsString({ message: 'El nombre de la categoría es obligatorio' })
    @MinLength(1, { message: 'El nombre de la categoría es obligatorio' })
    @MaxLength(100, { message: 'La categoría no puede superar 100 caracteres' })
    name!: string;
}