import { apiFetch, API_URL, ApiError } from "@/lib/api/client";
import { downloadFile } from "@/lib/api/files";

export interface ReportFile {
  id: string;
  title: string;
  description: string | null;
  fileName: string;
  mimeType: string;
  fileSize: number;
  registerDate: string;
  UploadedBy: { id: string; firstName: string; lastName: string };
}

interface ReportErrorBody {
  message?: string | string[];
}

export function listReportsRequest(token: string) {
  return apiFetch<ReportFile[]>("/reports", { token });
}

export async function uploadReportRequest(
  token: string,
  file: File,
  title: string,
  description: string,
) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("title", title);
  formData.append("description", description);
  let response: Response;
  try {
    response = await fetch(`${API_URL}/reports`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
      body: formData,
    });
  } catch {
    throw new ApiError(`No se pudo conectar con el servidor. Inicia el backend en ${API_URL}.`, 0);
  }
  const body = await response.json().catch(() => null) as ReportErrorBody | null;
  if (!response.ok) {
    const message = Array.isArray(body?.message)
      ? body.message.join(", ")
      : body?.message ?? "No se pudo subir el reporte";
    throw new ApiError(message, response.status);
  }
  return body as ReportFile;
}

export function downloadReportRequest(token: string, report: ReportFile) {
  return downloadFile(`/reports/${report.id}/download`, token, report.fileName);
}

export function deleteReportRequest(token: string, id: string) {
  return apiFetch<{ message: string }>(`/reports/${id}`, {
    method: "DELETE",
    token,
  });
}
