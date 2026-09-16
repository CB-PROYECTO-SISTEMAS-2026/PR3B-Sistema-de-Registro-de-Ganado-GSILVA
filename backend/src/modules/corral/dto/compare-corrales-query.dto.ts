import { Transform, Type } from 'class-transformer';
import { ArrayNotEmpty, ArrayUnique, IsArray, IsUUID } from 'class-validator';

export class CompareCorralesQueryDto {
    @Transform(({ value }) => {
        if (Array.isArray(value)) {
            return value.flatMap((item) =>
                typeof item === 'string' ? item.split(',') : item,
            );
        }

        if (typeof value === 'string') {
            return value.split(',');
        }

        return value;
    })
    @Type(() => String)
    @IsArray()
    @ArrayNotEmpty()
    @ArrayUnique()
    @IsUUID('all', { each: true })
    ids!: string[];
}
