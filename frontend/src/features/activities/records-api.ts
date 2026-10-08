import { apiFetch } from "@/lib/api/client";
import { downloadFile, uploadFile } from "@/lib/api/files";
import type { AnimalListFilters, AnimalListResponse } from "@/features/herd/types";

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

export interface ArtificialInseminationInput {
  fatherId: string;
  motherIds: string[];
  date: string;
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
  payload: {
    animalIds: string[];
    vaccineId: string;
    date: string;
    doseAmount?: number;
    observation?: string;
  },
) {
  return apiFetch<{ successCount: number }>("/vaccinations", {
    method: "POST",
    body: payload,
    token,
  });
}

export function updateVaccinationRequest(
  token: string,
  id: string,
  payload: { date: string; vaccineId: string; doseAmount?: number; observation?: string },
) {
  return apiFetch(`/vaccinations/${id}`, { method: "PATCH", body: payload, token });
}

export function createWeightingRequest(
  token: string,
  payload: {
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
  payload: { date: string; observation?: string; records: WeightingRecordInput[] },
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

export function updateArtificialInseminationRequest(
  token: string,
  id: string,
  payload: { fatherId: string; motherId: string; date: string; observation?: string },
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

export function importWeightingsRequest(token: string, file: File) {
  return uploadFile<ImportReport>("/weightings/import", token, file);
}
