import { IsArray, IsEnum, IsString } from 'class-validator';

export enum VaccineTypeDto {
    BRUCELOSIS = 'BRUCELOSIS',
    FIEBRE_AFTOSA = 'FIEBRE_AFTOSA',
    CARBUNCO = 'CARBUNCO',
    IBR_DVB = 'IBR_DVB',
    LEPTOSPIROSIS = 'LEPTOSPIROSIS',
    CLOSTRIDIOSIS = 'CLOSTRIDIOSIS',
}

export class ResetVaccinesDto {
    @IsArray()
    @IsEnum(VaccineTypeDto, { each: true })
    vaccines!: VaccineTypeDto[];
}
