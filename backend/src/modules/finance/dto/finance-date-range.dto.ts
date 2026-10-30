import { IsDateString, IsOptional } from 'class-validator';

export class FinanceDateRangeDto {
    @IsOptional()
    @IsDateString({}, { message: 'La fecha inicial no es válida' })
    from?: string;

    @IsOptional()
    @IsDateString({}, { message: 'La fecha final no es válida' })
    to?: string;
}