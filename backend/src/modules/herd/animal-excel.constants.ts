import {
  AnimalBreed,
  AnimalCategory,
  AnimalColor,
  AnimalGender,
  AnimalStatus,
} from '../../generated/prisma/enums';

export const GENDER_LABEL: Record<AnimalGender, string> = {
  MALE: 'Macho',
  FEMALE: 'Hembra',
};

export const CATEGORY_LABEL: Record<AnimalCategory, string> = {
  TORO: 'Toro',
  VACA: 'Vaca',
  NOVILLO: 'Novillo',
  VAQUILLONA: 'Vaquillona',
  TERNERO: 'Ternero',
  TERNERA: 'Ternera',
};

export const BREED_LABEL: Record<AnimalBreed, string> = {
  HOLSTEIN: 'Holstein',
  JERSEY: 'Jersey',
  PARDO_SUIZO: 'Pardo Suizo',
  GYR: 'Gyr',
  ANGUS: 'Angus',
  HEREFORD: 'Hereford',
  BRAHMAN: 'Brahman',
  NELORE: 'Nelore',
  CHAROLAIS: 'Charolais',
  LIMOUSIN: 'Limousin',
  SIMMENTAL: 'Simmental',
  CRIOLLO: 'Criollo',
  SANTA_GERTRUDIS: 'Santa Gertrudis',
  BRANGUS: 'Brangus',
  SIMBRAH: 'Simbrah',
};

export const COLOR_LABEL: Record<AnimalColor, string> = {
  NEGRO: 'Negro',
  COLORADO: 'Colorado',
  NEGRO_HOMOCIGOTA: 'Negro homocigota',
  COLORADO_HOMOCIGOTA: 'Colorado homocigota',
  BAYO: 'Bayo',
  BLANCO: 'Blanco',
  OVERO: 'Overo',
  GATEADO: 'Gateado',
};

export const STATUS_LABEL: Record<AnimalStatus, string> = {
  ACTIVE: 'Activo',
  SOLD: 'Vendido',
  DEAD: 'Muerto',
  INACTIVE: 'Inactivo',
};

function invertLabelMap<T extends string>(
  map: Record<T, string>,
): Map<string, T> {
  return new Map(
    Object.entries(map).map(([key, label]) => [
      (label as string).trim().toLowerCase(),
      key as T,
    ]),
  );
}

export const LABEL_TO_GENDER = invertLabelMap(GENDER_LABEL);
export const LABEL_TO_CATEGORY = invertLabelMap(CATEGORY_LABEL);
export const LABEL_TO_BREED = invertLabelMap(BREED_LABEL);
export const LABEL_TO_COLOR = invertLabelMap(COLOR_LABEL);
export const LABEL_TO_STATUS = invertLabelMap(STATUS_LABEL);
