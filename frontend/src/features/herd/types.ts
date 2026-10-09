export type AnimalGender = "MALE" | "FEMALE";

export type AnimalStatus = "ACTIVE" | "SOLD" | "DEAD" | "INACTIVE";

export type AnimalCategory =
  | "TORO"
  | "VACA"
  | "NOVILLO"
  | "VAQUILLONA"
  | "TERNERO"
  | "TERNERA";

export type AnimalColor =
  | "NEGRO"
  | "COLORADO"
  | "NEGRO_HOMOCIGOTA"
  | "COLORADO_HOMOCIGOTA"
  | "BAYO"
  | "BLANCO"
  | "OVERO"
  | "GATEADO";

export type AnimalBreed =
  | "HOLSTEIN"
  | "JERSEY"
  | "PARDO_SUIZO"
  | "GYR"
  | "ANGUS"
  | "HEREFORD"
  | "BRAHMAN"
  | "NELORE"
  | "CHAROLAIS"
  | "LIMOUSIN"
  | "SIMMENTAL"
  | "CRIOLLO"
  | "SANTA_GERTRUDIS"
  | "BRANGUS"
  | "SIMBRAH";

export interface Animal {
  id: string;
  tag: string;
  name: string | null;
  gender: AnimalGender;
  color: AnimalColor | null;
  category: AnimalCategory | null;
  breed: AnimalBreed | null;
  birthDate: string | null;
  observation: string | null;
  status: AnimalStatus;
  registerDate: string;
  updateDate: string;
  currentCorralId: string | null;
}

export interface AnimalListResponse {
  items: Animal[];
  total: number;
  page: number;
  limit: number;
}

export interface AnimalSummary {
  active: number;
  female: number;
  male: number;
  sold: number;
  dead: number;
}

export interface AnimalListFilters {
  search?: string;
  category?: AnimalCategory;
  breed?: AnimalBreed;
  status?: AnimalStatus;
  page?: number;
  limit?: number;
}

export interface CreateAnimalPayload {
  tag: string;
  name?: string;
  gender: AnimalGender;
  color?: AnimalColor;
  category?: AnimalCategory;
  breed?: AnimalBreed;
  birthDate?: string;
  observation?: string;
  status?: AnimalStatus;
  currentCorralId?: string;
}

export type UpdateAnimalPayload = Partial<CreateAnimalPayload>;

export interface ImportRowError {
  row: number;
  reason: string;
}

export interface ImportReport {
  totalRows: number;
  successCount: number;
  errorCount: number;
  errors: ImportRowError[];
}
