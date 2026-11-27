import type { ActivityFieldsValue, ActivityFieldsUpdate } from "./components/ActivityFields";
import { API_URL, ApiError, apiFetch, connectionApiError } from "@/lib/api/client";
import { downloadFile } from "@/lib/api/files";
import type { AnimalListFilters, AnimalListResponse } from "@/features/herd/types";

export type BreedingServiceType =
  | "ARTIFICIAL_INSEMINATION"
  | "NATURAL_MATING";

export interface BreedingRecord {
  id: string;
  type: BreedingServiceType;
  date: string;
  dueDate: string | null;
  pregnancyState: "SERVICE_RECORDED" | "PREGNANT" | "NOT_PREGNANT" | "CALVED" | "LOSS";
  Mother: { id: string; tag: string; name: string | null };
  Father: { id: string; tag: string; name: string | null } | null;
}

export interface CalfInput {
  tag: string;
  name?: string;
  gender: "MALE" | "FEMALE";
}

export function listBreedingsRequest(token: string) {
  return apiFetch<BreedingRecord[]>("/breedings", { token });
}

export function createCalvingRequest(token: string, payload: ActivityFieldsValue & {
  breedingId: string;
  date: string;
  corralId?: string;
  observation?: string;
  calves: CalfInput[];
}) {
  return apiFetch<{ id: string }>("/reproductive-records/calvings", { method: "POST", body: payload, token });
}

export function updateCalvingRequest(
  token: string,
  id: string,
  payload: {
    date: string;
    observation?: string;
    calves?: Array<{
      id?: string;
      tag: string;
      name?: string;
      gender: "MALE" | "FEMALE";
    }>;
  },
) {
  return apiFetch(`/reproductive-records/calvings/${id}`, { method: "PATCH", body: payload, token });
}

export function createPregnancyCheckRequest(token: string, payload: ActivityFieldsValue & {
  breedingId: string;
  date: string;
  method: "RECTAL" | "ULTRASOUND";
  diagnosis: "PREGNANT" | "NOT_PREGNANT";
  observation?: string;
}) {
  return apiFetch<{ id: string }>("/reproductive-records/pregnancy-checks", { method: "POST", body: payload, token });
}

export function updatePregnancyCheckRequest(token: string, id: string, payload: {
  date: string;
  method: "RECTAL" | "ULTRASOUND";
  diagnosis: "PREGNANT" | "NOT_PREGNANT";
  observation?: string;
}) {
  return apiFetch(`/reproductive-records/pregnancy-checks/${id}`, { method: "PATCH", body: payload, token });
}

export function createPregnancyLossRequest(token: string, payload: ActivityFieldsValue & {
  breedingId: string;
  date: string;
  type: "ABORTION" | "EMBRYONIC_LOSS" | "STILLBIRTH" | "OTHER";
  probableCause?: string;
  observation?: string;
}) {
  return apiFetch<{ id: string }>("/reproductive-records/pregnancy-losses", { method: "POST", body: payload, token });
}

export function updatePregnancyLossRequest(token: string, id: string, payload: {
  date: string;
  type: "ABORTION" | "EMBRYONIC_LOSS" | "STILLBIRTH" | "OTHER";
  probableCause?: string;
  observation?: string;
}) {
  return apiFetch(`/reproductive-records/pregnancy-losses/${id}`, { method: "PATCH", body: payload, token });
}

export function listLivestockAnimalsRequest(token: string, filters: AnimalListFilters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return apiFetch<AnimalListResponse>(`/livestock-records/animals?${params.toString()}`, { token });
}

export interface VaccineOption {
  id: string;
  name: string;
  lot: string | null;
  dose: string | null;
  administrationRoute: string | null;
  description: string | null;
}

export interface WeightingRecordInput {
  animalId: string;
  weight: number;
}

export interface ArtificialInseminationInput extends ActivityFieldsValue {
  fatherId: string;
  motherIds: string[];
  date: string;
  type?: BreedingServiceType;
  observation?: string;
}

export interface ImportReport {
  totalRows: number;
  successCount: number;
  errorCount: number;
  errors: { row: number; reason: string }[];
}

export function listVaccinesRequest(token: string) {
  return apiFetch<VaccineOption[]>("/vaccinations/vaccines", { token });
}

export function createVaccineRequest(
  token: string,
  payload: Pick<
    VaccineOption,
    "name" | "lot" | "dose" | "administrationRoute" | "description"
  >,
) {
  return apiFetch<VaccineOption>("/vaccinations/vaccines", {
    method: "POST",
    body: payload,
    token,
  });
}

export function createVaccinationRequest(
  token: string,
  payload: ActivityFieldsValue & {
    vaccineId: string;
    date: string;
    observation?: string;
    records: Array<{ animalId: string; doseAmount?: number }>;
  },
) {
  return apiFetch<{ successCount: number }>("/vaccinations", {
    method: "POST",
    body: payload,
    token,
  });
}

export interface VaccinationBatch {
  id: string;
  batchId: string | null;
  date: string;
  observation: string | null;
  vaccineId: string | null;
  doseAmount: number | null;
  administrationRoute: string | null;
  animals: {
    activityId: string;
    animalId: string;
    tag: string;
    name: string | null;
  }[];
}

export function getVaccinationBatchRequest(token: string, id: string) {
  return apiFetch<VaccinationBatch>(`/vaccinations/${id}/batch`, { token });
}

export function updateVaccinationRequest(
  token: string,
  id: string,
  payload: Partial<ActivityFieldsUpdate> & {
    date: string;
    vaccineId: string;
    animalIds: string[];
    doseAmount?: number;
    observation?: string;
    administrationRoute?: string;
  },
) {
  return apiFetch(`/vaccinations/${id}`, { method: "PATCH", body: payload, token });
}

export function createWeightingRequest(
  token: string,
  payload: ActivityFieldsValue & {
    date: string;
    observation?: string;
    records: WeightingRecordInput[];
  },
) {
  return apiFetch<{ activityId: string; successCount: number }>("/weightings", {
    method: "POST",
    body: payload,
    token,
  });
}

export function updateWeightingRequest(
  token: string,
  id: string,
  payload: Partial<ActivityFieldsUpdate> & { date: string; observation?: string; records: WeightingRecordInput[] },
) {
  return apiFetch(`/weightings/${id}`, { method: "PATCH", body: payload, token });
}

export function createArtificialInseminationRequest(
  token: string,
  payload: ArtificialInseminationInput,
) {
  return apiFetch<{ successCount: number }>(
    "/breedings/artificial-insemination",
    { method: "POST", body: payload, token },
  );
}

export interface BreedingBatch {
  id: string;
  batchId: string | null;
  date: string;
  type: BreedingServiceType;
  fatherId: string | null;
  mothers: {
    activityId: string;
    animalId: string;
    tag: string;
    name: string | null;
  }[];
}

export function getBreedingBatchRequest(token: string, id: string) {
  return apiFetch<BreedingBatch>(`/breedings/${id}/batch`, { token });
}

export function updateArtificialInseminationRequest(
  token: string,
  id: string,
  payload: Partial<ActivityFieldsUpdate> & {
    fatherId: string;
    motherIds: string[];
    date: string;
    type?: BreedingServiceType;
    observation?: string;
  },
) {
  return apiFetch(`/breedings/${id}/artificial-insemination`, {
    method: "PATCH",
    body: payload,
    token,
  });
}

export function downloadWeightingTemplateRequest(token: string) {
  return downloadFile(
    "/weightings/import/template",
    token,
    "plantilla-pesajes.xlsx",
  );
}

export async function importWeightingsRequest(token: string, file: File, fields: ActivityFieldsValue) {
  const body = new FormData();
  body.append("file", file);
  for (const [key, value] of Object.entries(fields)) if (value) body.append(key, value);
  let response: Response;
  try {
    response = await fetch(`${API_URL}/weightings/import`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
      body,
    });
  } catch {
    throw connectionApiError();
  }
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      Array.isArray(result?.message)
        ? result.message.join(", ")
        : (result?.message ?? "No se pudo importar el archivo."),
      response.status,
    );
  }
  return result as ImportReport;
}
