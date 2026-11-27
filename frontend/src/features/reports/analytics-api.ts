import { apiFetch } from "@/lib/api/client";
import { downloadFile } from "@/lib/api/files";

export const reportTypes = {
  reproduction: "Reproducción", production: "Producción", evolution: "Evolución",
  mortality: "Mortalidad", vaccines: "Vacunas", finance: "Finanzas", ranking: "Ranking del rodeo", weighting: "Pesaje",
} as const;
export type ReportType = keyof typeof reportTypes;
export interface ReportQuery { type: ReportType; from: string; to: string }
export interface AnalyticsReport extends ReportQuery {
  title: string;
  generatedAt: string;
  metrics: { label: string; value: number; unit?: string }[];
  columns: { key: string; label: string }[];
  rows: Record<string, string | number | null>[];
  series: { label: string; value: number }[];
  notes: string[];
}
export function getAnalytics(token: string, query: ReportQuery) {
  return apiFetch<AnalyticsReport>(`/reports/analytics?${new URLSearchParams({ ...query })}`, { token });
}
export function exportAnalytics(token: string, query: ReportQuery) {
  return downloadFile(`/reports/analytics/export?${new URLSearchParams({ ...query })}`, token, `arreo-${query.type}-${query.from}-${query.to}.xlsx`);
}
