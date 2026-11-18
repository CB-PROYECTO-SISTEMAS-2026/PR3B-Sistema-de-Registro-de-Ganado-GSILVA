import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { FinanceType } from '../../../generated/prisma/enums';
import { FinanceDateRangeDto } from './finance-date-range.dto';

export class ListTransactionsQueryDto extends FinanceDateRangeDto {
    @IsOptional()
    @IsEnum(FinanceType, { message: 'El tipo debe ser INGRESO o GASTO' })
    type?: FinanceType;

    @IsOptional()
    @IsString()
    @MaxLength(100, { message: 'La categoría no puede superar 100 caracteres' })
    category?: string;
}