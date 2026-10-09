import { IsOptional, IsEnum, IsDateString } from 'class-validator';
import { NoveltyType } from '../../../generated/prisma/enums';

export class ListNoveltyQueryDto {
    @IsOptional()
    @IsEnum(NoveltyType)
    type?: NoveltyType;

    @IsOptional()
    @IsDateString()
    from?: string;

    @IsOptional()
    @IsDateString()
    to?: string;

    @IsOptional()
    page?: number;

    @IsOptional()
    limit?: number;
}
