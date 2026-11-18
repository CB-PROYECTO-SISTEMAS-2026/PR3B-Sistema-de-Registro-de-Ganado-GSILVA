import { Transform, Type } from 'class-transformer';
import { FinanceType } from '../../../generated/prisma/enums';
import {
    IsDateString,
    IsEnum,
    IsNumber,
    IsOptional,
    IsString,
    Matches,
    Max,
    MaxLength,
    Min,
} from 'class-validator';

export class UpdateTransactionDto {
    @IsOptional()
    @IsEnum(FinanceType, { message: 'El tipo debe ser INGRESO o GASTO' })
    type?: FinanceType;

    @IsOptional()
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @IsString({ message: 'La categoría debe ser texto' })
    @MaxLength(100, { message: 'La categoría no puede superar 100 caracteres' })
    category?: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber(
        { maxDecimalPlaces: 2 },
        { message: 'El monto debe ser un número con máximo 2 decimales' },
    )
    @Min(0.01, { message: 'El monto debe ser mayor que cero' })
    @Max(999999999999.99, { message: 'El monto supera el máximo permitido' })
    amount?: number;

    @IsOptional()
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim().toUpperCase() : value,
    )
    @Matches(/^[A-Z]{3}$/, {
        message: 'La moneda debe ser un código de 3 letras, por ejemplo USD',
    })
    currency?: string;

    @IsOptional()
    @IsDateString({ strict: true }, { message: 'La fecha no es válida' })
    date?: string;

    @IsOptional()
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @IsString({ message: 'La descripción debe ser texto' })
    @MaxLength(500, { message: 'La descripción no puede superar 500 caracteres' })
    description?: string;
}