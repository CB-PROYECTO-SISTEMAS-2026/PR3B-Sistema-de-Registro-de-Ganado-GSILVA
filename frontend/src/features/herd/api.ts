import { apiFetch } from "@/lib/api/client";
import { downloadFile, uploadFile } from "@/lib/api/files";
import type {
  Animal,
  AnimalListFilters,
  AnimalListResponse,
  AnimalSummary,
  CreateAnimalPayload,
  ImportReport,
  UpdateAnimalPayload,
} from "./types";

function buildQuery(filters: AnimalListFilters): string {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.category) params.set("category", filters.category);
  if (filters.breed) params.set("breed", filters.breed);
  if (filters.status) params.set("status", filters.status);
  if (filters.page) params.set("page", String(filters.page));
  if (filters.limit) params.set("limit", String(filters.limit));
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function listAnimalsRequest(token: string, filters: AnimalListFilters) {
  return apiFetch<AnimalListResponse>(`/animals${buildQuery(filters)}`, {
    token,
  });
}

export function animalSummaryRequest(token: string) {
  return apiFetch<AnimalSummary>("/animals/summary", { token });
}

export function getAnimalRequest(token: string, id: string) {
  return apiFetch<Animal>(`/animals/${id}`, { token });
}

export function createAnimalRequest(
  token: string,
  payload: CreateAnimalPayload,
) {
  return apiFetch<Animal>("/animals", {
    method: "POST",
    body: payload,
    token,
  });
}

export function updateAnimalRequest(
  token: string,
  id: string,
  payload: UpdateAnimalPayload,
) {
  return apiFetch<Animal>(`/animals/${id}`, {
    method: "PATCH",
    body: payload,
    token,
  });
}

export function deleteAnimalRequest(token: string, id: string) {
  return apiFetch<void>(`/animals/${id}`, { method: "DELETE", token });
}

export function downloadAnimalImportTemplateRequest(token: string) {
  return downloadFile(
    "/animals/import/template",
    token,
    "plantilla-carga-animales.xlsx",
  );
}

export function importAnimalsRequest(token: string, file: File) {
  return uploadFile<ImportReport>("/animals/import", token, file);
}
