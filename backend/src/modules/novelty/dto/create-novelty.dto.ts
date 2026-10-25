import { IsString, IsEnum, IsOptional, MaxLength } from 'class-validator';
import { NoveltyType } from '../../../generated/prisma/enums';

export class CreateNoveltyDto {
    @IsString()
    @MaxLength(200)
    title!: string;

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    description?: string;

    @IsEnum(NoveltyType)
    type!: NoveltyType;

    @IsOptional()
    @IsString()
    @MaxLength(200)
    location?: string;
}
