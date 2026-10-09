import type {
  AnimalBreed,
  AnimalCategory,
  AnimalColor,
  AnimalGender,
  AnimalStatus,
} from "./types";

export const GENDER_LABEL: Record<AnimalGender, string> = {
  MALE: "Macho",
  FEMALE: "Hembra",
};

export const CATEGORY_LABEL: Record<AnimalCategory, string> = {
  TORO: "Toro",
  VACA: "Vaca",
  NOVILLO: "Novillo",
  VAQUILLONA: "Vaquillona",
  TERNERO: "Ternero",
  TERNERA: "Ternera",
};

export const STATUS_LABEL: Record<AnimalStatus, string> = {
  ACTIVE: "Activo",
  SOLD: "Vendido",
  DEAD: "Muerto",
  INACTIVE: "Inactivo",
};

export const DEATH_CAUSE_LABEL = {
  DISEASE: "Enfermedad",
  ACCIDENT: "Accidente",
  CALVING: "Parto",
  OLD_AGE: "Vejez",
  PREDATION: "Depredación",
  UNKNOWN: "Desconocido",
  OTHER: "Otra",
} as const;

export type DeathCause = keyof typeof DEATH_CAUSE_LABEL;

export const COLOR_LABEL: Record<AnimalColor, string> = {
  NEGRO: "Negro",
  COLORADO: "Colorado",
  NEGRO_HOMOCIGOTA: "Negro homocigota",
  COLORADO_HOMOCIGOTA: "Colorado homocigota",
  BAYO: "Bayo",
  BLANCO: "Blanco",
  OVERO: "Overo",
  GATEADO: "Gateado",
};

export const BREED_LABEL: Record<AnimalBreed, string> = {
  HOLSTEIN: "Holstein",
  JERSEY: "Jersey",
  PARDO_SUIZO: "Pardo Suizo",
  GYR: "Gyr",
  ANGUS: "Angus",
  HEREFORD: "Hereford",
  BRAHMAN: "Brahman",
  NELORE: "Nelore",
  CHAROLAIS: "Charolais",
  LIMOUSIN: "Limousin",
  SIMMENTAL: "Simmental",
  CRIOLLO: "Criollo",
  SANTA_GERTRUDIS: "Santa Gertrudis",
  BRANGUS: "Brangus",
  SIMBRAH: "Simbrah",
};
