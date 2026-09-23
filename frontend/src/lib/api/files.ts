import { API_URL, ApiError } from "./client";

interface ErrorBody {
  message?: string | string[];
}

async function throwApiError(response: Response): Promise<never> {
  const data = await response.json().catch(() => null);
  const errorBody = data as ErrorBody | null;
  const message = Array.isArray(errorBody?.message)
    ? errorBody.message.join(", ")
    : (errorBody?.message ?? "Ocurrió un error inesperado");
  throw new ApiError(message, response.status);
}

export async function downloadFile(
  path: string,
  token: string,
  filename: string,
): Promise<void> {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    credentials: "include",
  });

  if (!response.ok) {
    await throwApiError(response);
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function uploadFile<T>(
  path: string,
  token: string,
  file: File,
): Promise<T> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    credentials: "include",
    body: formData,
  });

  if (!response.ok) {
    await throwApiError(response);
  }

  return (await response.json()) as T;
}
