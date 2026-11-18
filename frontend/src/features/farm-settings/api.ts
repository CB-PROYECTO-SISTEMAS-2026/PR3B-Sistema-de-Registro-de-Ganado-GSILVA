import { apiFetch } from "@/lib/api/client";

export type AppLocale = "es-419" | "en";
export interface FarmSettings {
  farmName: string;
  defaultLocale: AppLocale;
  version: number;
}
export interface CatalogVaccine {
  id: string;
  name: string;
  lot: string | null;
  dose: string | null;
  administrationRoute: string | null;
  description: string | null;
  obligatory: boolean;
  status: "ACTIVE" | "INACTIVE";
}
export const getFarmSettings = (token: string) =>
  apiFetch<FarmSettings>("/farm-settings", { token });
export const saveFarmSettings = (token: string, body: FarmSettings) =>
  apiFetch<FarmSettings>("/farm-settings", {
    token,
    method: "PATCH",
    body: {
      farmName: body.farmName,
      defaultLocale: body.defaultLocale,
      version: body.version,
    },
  });
export const getCatalogVaccines = (token: string) =>
  apiFetch<CatalogVaccine[]>("/farm-settings/vaccines", { token });
export const saveCatalogVaccine = (
  token: string,
  body: Omit<CatalogVaccine, "id">,
  id?: string,
) =>
  apiFetch<CatalogVaccine>(`/farm-settings/vaccines${id ? `/${id}` : ""}`, {
    token,
    method: id ? "PATCH" : "POST",
    body,
  });
