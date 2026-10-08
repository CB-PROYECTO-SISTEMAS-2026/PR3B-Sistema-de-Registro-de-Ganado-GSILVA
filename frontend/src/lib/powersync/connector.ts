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
        const record = { ...op.opData, id: op.id };

        if (op.op === UpdateType.PUT) {
          await request(apiUrl, accessToken, "POST", tableToPath(op.table), toCreateBody(op.table, record));
        } else if (op.op === UpdateType.PATCH) {
          await request(
            apiUrl,
            accessToken,
            "PATCH",
            `${tableToPath(op.table)}/${op.id}`,
            toPatchBody(op.table, op.opData ?? {}),
          );
        } else if (op.op === UpdateType.DELETE) {
          await request(apiUrl, accessToken, "DELETE", `${tableToPath(op.table)}/${op.id}`);
        }
      }

      await transaction.complete();
    } catch (error) {
      console.error("PowerSync upload falló; se reintenta", error);
      throw error;
    }
  }
}

function tableToPath(table: string): string {
  switch (table) {
    case "Animal":
      return "/animals";
    case "Corral":
      return "/corrales";
    default:
      throw new Error(`Tabla sin ruta de upload: ${table}`);
  }
}

function omitEmpty(value: unknown) {
  if (value === "" || value === null || value === undefined) {
    return undefined;
  }
  return value;
}

function toCreateBody(table: string, record: Record<string, unknown>) {
  if (table === "Animal") {
    return {
      id: record.id,
      tag: record.tag,
      name: omitEmpty(record.name),
      gender: record.gender,
      color: omitEmpty(record.color),
      category: omitEmpty(record.category),
      breed: omitEmpty(record.breed),
      birthDate: omitEmpty(record.birthDate),
      observation: omitEmpty(record.observation),
      status: omitEmpty(record.status),
      currentCorralId: omitEmpty(record.currentCorralId),
    };
  }

  return {
    id: record.id,
    nombre: record.nombre,
    hectareas: omitEmpty(record.hectareas),
    capacidadMaxima: record.capacidadMaxima,
  };
}

function toPatchBody(table: string, record: Record<string, unknown>) {
  const { id: _id, userId: _userId, registerDate: _registerDate, updateDate: _updateDate, createdAt: _createdAt, updatedAt: _updatedAt, ...rest } = record;
  if (table === "Animal") {
    return {
      tag: omitEmpty(rest.tag),
      name: omitEmpty(rest.name),
      gender: omitEmpty(rest.gender),
      color: omitEmpty(rest.color),
      category: omitEmpty(rest.category),
      breed: omitEmpty(rest.breed),
      birthDate: omitEmpty(rest.birthDate),
      observation: omitEmpty(rest.observation),
      status: omitEmpty(rest.status),
      currentCorralId: omitEmpty(rest.currentCorralId),
    };
  }
  return {
    nombre: omitEmpty(rest.nombre),
    hectareas: omitEmpty(rest.hectareas),
    capacidadMaxima: omitEmpty(rest.capacidadMaxima),
  };
}

async function request(
  apiUrl: string,
  accessToken: string,
  method: string,
  path: string,
  body?: unknown,
) {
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

  if (!response.ok && !(method === "DELETE" && response.status === 404)) {
    throw new Error(`API ${method} ${path} → ${response.status}`);
  }
}
