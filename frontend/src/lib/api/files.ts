import { API_URL, ApiError, connectionApiError } from "./client";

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
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
    });
  } catch {
    throw connectionApiError();
  }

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

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
      body: formData,
    });
  } catch {
    throw connectionApiError();
  }

  if (!response.ok) {
    await throwApiError(response);
  }

  return (await response.json()) as T;
}
