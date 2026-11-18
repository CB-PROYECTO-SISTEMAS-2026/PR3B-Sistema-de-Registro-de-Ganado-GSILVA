export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface ApiFetchOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string | null;
}

interface ErrorBody {
  message?: string | string[];
}

type SessionRecovery = (failedToken: string) => Promise<string | null>;
let sessionRecovery: SessionRecovery | null = null;

export function registerSessionRecovery(recover: SessionRecovery) {
  sessionRecovery = recover;
  return () => { if (sessionRecovery === recover) sessionRecovery = null; };
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  async function send(token?: string | null) {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    try {
      return await fetch(`${API_URL}${path}`, {
        method: options.method ?? "GET",
        headers,
        credentials: "include",
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      });
    } catch {
      throw new ApiError(`No se pudo conectar con el servidor. Inicia el backend en ${API_URL}.`, 0);
    }
  }

  let response = await send(options.token);
  // Only a failed authenticated request is retried, once. A 403 is a real
  // permission denial and must never trigger recovery or a write retry.
  if (response.status === 401 && options.token && sessionRecovery) {
    const renewed = await sessionRecovery(options.token);
    if (renewed) response = await send(renewed);
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errorBody = data as ErrorBody | null;
    const message = Array.isArray(errorBody?.message)
      ? errorBody.message.join(", ")
      : (errorBody?.message ?? "Ocurrió un error inesperado");
    throw new ApiError(message, response.status);
  }

  return data as T;
}
