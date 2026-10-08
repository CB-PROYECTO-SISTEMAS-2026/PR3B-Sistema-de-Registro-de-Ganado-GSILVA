import {
  type CommonPowerSyncDatabase,
  type PowerSyncBackendConnector,
  UpdateType,
} from "@powersync/web";
import { getPowerSyncAccessToken } from "./access-token";

export class BackendConnector implements PowerSyncBackendConnector {
  async fetchCredentials() {
    const endpoint = process.env.NEXT_PUBLIC_POWERSYNC_URL;
    const token = process.env.NEXT_PUBLIC_POWERSYNC_TOKEN;

    if (!endpoint || !token) {
      return null;
    }

    return { endpoint, token };
  }

  async uploadData(database: CommonPowerSyncDatabase): Promise<void> {
    const transaction = await database.getNextCrudTransaction();
    if (!transaction) {
      return;
    }

    const apiUrl = process.env.NEXT_PUBLIC_API_URL;
    const accessToken = getPowerSyncAccessToken();
    if (!apiUrl || !accessToken) {
      throw new Error(
        "Upload en cola: falta API URL o sesión. El SDK reintentará al reconectar.",
      );
    }

    try {
      for (const op of transaction.crud) {
        const record = { ...(op.opData ?? {}), id: op.id } as Record<string, unknown>;

        if (op.op === UpdateType.PUT) {
          if (op.table === "Death") {
            await ensureAnimalExists(database, apiUrl, accessToken, String(record.animalId ?? ""));
          }
          const status = await request(
            apiUrl,
            accessToken,
            "POST",
            tableToPath(op.table),
            toCreateBody(op.table, record),
          );
          if (status === 404 && op.table === "Death") {
            await ensureAnimalExists(database, apiUrl, accessToken, String(record.animalId ?? ""));
            await request(
              apiUrl,
              accessToken,
              "POST",
              "/deaths",
              toCreateBody("Death", record),
            );
          }
        } else if (op.op === UpdateType.PATCH) {
          const status = await request(
            apiUrl,
            accessToken,
            "PATCH",
            `${tableToPath(op.table)}/${op.id}`,
            toPatchBody(op.table, op.opData ?? {}),
          );
          if (status === 404 && op.table === "Animal") {
            await ensureAnimalExists(database, apiUrl, accessToken, op.id);
          }
        } else if (op.op === UpdateType.DELETE) {
          if (op.table === "Animal") {
            const status = await request(apiUrl, accessToken, "PATCH", `/animals/${op.id}`, {
              status: "INACTIVE",
            });
            if (status === 404) {
              await ensureAnimalExists(database, apiUrl, accessToken, op.id);
            }
          } else {
            await request(apiUrl, accessToken, "DELETE", `${tableToPath(op.table)}/${op.id}`);
          }
        }
      }

      await transaction.complete();
    } catch (error) {
      console.error("PowerSync upload falló; se reintenta", error);
      throw error;
    }
  }
}

async function ensureAnimalExists(
  database: CommonPowerSyncDatabase,
  apiUrl: string,
  accessToken: string,
  animalId: string,
) {
  if (!animalId) return;
  const row = await database.getOptional<Record<string, unknown>>(
    "SELECT * FROM Animal WHERE id = ?",
    [animalId],
  );
  if (!row) return;
  const status = await request(
    apiUrl,
    accessToken,
    "POST",
    "/animals",
    toCreateBody("Animal", { ...row, id: animalId }),
  );
  if (status !== 200 && status !== 201 && status !== 409) {
    throw new Error(`API POST /animals → ${status}`);
  }
}

function tableToPath(table: string): string {
  switch (table) {
    case "Animal":
      return "/animals";
    case "Corral":
      return "/corrales";
    case "Death":
      return "/deaths";
    case "Activity":
      return "/activities";
    default:
      throw new Error(`Tabla sin ruta de upload: ${table}`);
  }
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function compact(record: Record<string, unknown>) {
  const body: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (value === "" || value === null || value === undefined) continue;
    body[key] = value;
  }
  return body;
}

function toDateOnly(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const date = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined;
}

function toUuid(value: unknown) {
  return typeof value === "string" && UUID_RE.test(value) ? value : undefined;
}

function toCreateBody(table: string, record: Record<string, unknown>) {
  if (table === "Animal") {
    return compact({
      id: toUuid(record.id) ?? record.id,
      tag: record.tag,
      name: record.name,
      gender: record.gender,
      color: record.color,
      category: record.category,
      breed: record.breed,
      birthDate: toDateOnly(record.birthDate),
      observation: record.observation,
      status: record.status,
      currentCorralId: toUuid(record.currentCorralId),
    });
  }

  if (table === "Death") {
    return compact({
      id: record.id,
      animalId: record.animalId,
      date: toDateOnly(record.date) ?? record.date,
      cause: record.cause,
      observations: record.observations,
    });
  }

  if (table === "Activity") {
    return compact({
      id: record.id,
      title: record.title,
      description: record.description,
      priority: record.priority,
      category: record.category,
      expirationDate: toDateOnly(record.expirationDate),
      responsibleId: toUuid(record.responsibleId),
      animalId: toUuid(record.animalId),
      corralId: toUuid(record.corralId),
    });
  }

  return compact({
    id: record.id,
    nombre: record.nombre,
    hectareas: record.hectareas === "" ? undefined : record.hectareas,
    capacidadMaxima: record.capacidadMaxima,
  });
}

function toPatchBody(table: string, record: Record<string, unknown>) {
  const changed = (mapped: Record<string, unknown>) =>
    compact(
      Object.fromEntries(
        Object.entries(mapped).filter(([key]) =>
          Object.prototype.hasOwnProperty.call(record, key),
        ),
      ),
    );

  if (table === "Animal") {
    return changed({
      tag: record.tag,
      name: record.name,
      gender: record.gender,
      color: record.color,
      category: record.category,
      breed: record.breed,
      birthDate: toDateOnly(record.birthDate),
      observation: record.observation,
      status: record.status,
      currentCorralId: toUuid(record.currentCorralId),
    });
  }

  if (table === "Activity") {
    return changed({
      title: record.title,
      description: record.description,
      priority: record.priority,
      category: record.category,
      status: record.status,
      expirationDate: toDateOnly(record.expirationDate),
      responsibleId: toUuid(record.responsibleId),
      animalId: toUuid(record.animalId),
      corralId: toUuid(record.corralId),
    });
  }

  return changed({
    nombre: record.nombre,
    hectareas: record.hectareas,
    capacidadMaxima: record.capacidadMaxima,
  });
}

async function request(
  apiUrl: string,
  accessToken: string,
  method: string,
  path: string,
  body?: unknown,
): Promise<number> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
  };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${apiUrl}${path}`, {
    method,
    headers,
    credentials: "include",
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (
    response.ok ||
    response.status === 409 ||
    (response.status === 404 && (method === "PATCH" || method === "DELETE" || path === "/deaths"))
  ) {
    return response.status;
  }

  const details = await response.text().catch(() => "");
  throw new Error(
    `API ${method} ${path} → ${response.status}${details ? `: ${details}` : ""}`,
  );
}
