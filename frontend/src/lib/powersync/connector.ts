import {
  type CommonPowerSyncDatabase,
  type CrudEntry,
  type PowerSyncBackendConnector,
  UpdateType,
} from "@powersync/web";
import { API_URL } from "@/lib/api/client";
import { resolveCorralForUpload } from "@/features/corrals/capacity";
import { getPowerSyncAccessToken } from "./access-token";

export class BackendConnector implements PowerSyncBackendConnector {
  async fetchCredentials() {
    const accessToken = getPowerSyncAccessToken();
    if (!accessToken) {
      return null;
    }

    const response = await fetch(`${API_URL}/auth/powersync-token`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      credentials: "include",
    });
    if (!response.ok) {
      throw new Error(`API GET /auth/powersync-token → ${response.status}`);
    }

    const { endpoint, token } = (await response.json()) as {
      endpoint: string;
      token: string;
    };
    return { endpoint, token };
  }

  async uploadData(database: CommonPowerSyncDatabase): Promise<void> {
    const transaction = await database.getNextCrudTransaction();
    if (!transaction) {
      return;
    }

    const apiUrl = API_URL;
    const accessToken = getPowerSyncAccessToken();
    if (!apiUrl || !accessToken) {
      throw new Error(
        "Upload en cola: falta API URL o sesión. El SDK reintentará al reconectar.",
      );
    }

    try {
      if (transaction.crud.some((op) => op.table === "Transfer" && op.op === UpdateType.PUT)) {
        await request(
          apiUrl,
          accessToken,
          "POST",
          "/transfers",
          toTransferBody(transaction.crud),
        );
        await transaction.complete();
        return;
      }

      for (const op of transaction.crud) {
        let record = { ...(op.opData ?? {}), id: op.id } as Record<string, unknown>;
        if (op.table === "Corral" && (op.op === UpdateType.PUT || op.op === UpdateType.PATCH)) {
          record = await resolveCorralForUpload(database, op.id, record);
        }

        if (op.op === UpdateType.PUT) {
          // Detalles clínicos: los sube el padre tipado.
          if (
            op.table === "VaccinationDetail" ||
            op.table === "WeightingDetail"
          ) {
            continue;
          }

          // Activity cubierta por el registro clínico 1:1 (mismo id).
          if (op.table === "Activity") {
            const covered = await hasClinicalChild(database, op.id);
            if (covered) continue;
          }

          if (op.table === "Vaccination") {
            await uploadVaccination(database, apiUrl, accessToken, op.id, record);
            continue;
          }
          if (op.table === "Weighting") {
            await uploadWeighting(database, apiUrl, accessToken, op.id, record);
            continue;
          }
          if (op.table === "Breeding") {
            await uploadBreeding(database, apiUrl, accessToken, op.id, record);
            continue;
          }
          if (op.table === "Vaccine") {
            await request(apiUrl, accessToken, "POST", "/vaccinations/vaccines", {
              id: op.id,
              name: record.name,
              dose: record.dose,
              administrationRoute: record.administrationRoute,
              type: record.type,
            });
            continue;
          }
          // Calving / PregnancyCheck / PregnancyLoss: subir vía Activity genérica ya hecha
          // o endpoints tipados cuando el Activity no se saltó. Si hay Activity local, PATCH no aplica en PUT.
          if (
            op.table === "Calving" ||
            op.table === "PregnancyCheck" ||
            op.table === "PregnancyLoss"
          ) {
            await uploadReproductive(database, apiUrl, accessToken, op.table, op.id, record);
            continue;
          }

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
          if (status === 409 && op.table === "Animal") {
            console.warn(`Animal ${op.id} rechazado por identificación duplicada; se descarta la copia local`);
            await database.execute("DELETE FROM Animal WHERE id = ?", [op.id]);
          }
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
          } else if (op.table === "Corral") {
            const status = await request(apiUrl, accessToken, "PATCH", `/corrales/${op.id}`, {
              status: "INACTIVE",
            });
            if (status === 404) {
              await request(
                apiUrl,
                accessToken,
                "POST",
                "/corrales",
                toCreateBody("Corral", record),
              );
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

async function hasClinicalChild(database: CommonPowerSyncDatabase, activityId: string) {
  const tables = ["Vaccination", "Weighting", "Breeding", "Calving", "PregnancyCheck"] as const;
  for (const table of tables) {
    const row = await database.getOptional<{ id: string }>(
      `SELECT id FROM ${table} WHERE id = ?`,
      [activityId],
    );
    if (row) return true;
  }
  const loss = await database.getOptional<{ id: string }>(
    `SELECT id FROM PregnancyLoss WHERE activityId = ?`,
    [activityId],
  );
  return Boolean(loss);
}

async function loadActivityFields(database: CommonPowerSyncDatabase, id: string) {
  const activity = await database.getOptional<Record<string, unknown>>(
    "SELECT * FROM Activity WHERE id = ?",
    [id],
  );
  if (!activity) return null;
  return compact({
    id,
    title: activity.title,
    description: activity.description,
    priority: activity.priority ?? "MEDIUM",
    expirationDate: toDateOnly(activity.expirationDate),
    responsibleId: toUuid(activity.responsibleId),
  });
}

async function uploadVaccination(
  database: CommonPowerSyncDatabase,
  apiUrl: string,
  accessToken: string,
  id: string,
  record: Record<string, unknown>,
) {
  const fields = await loadActivityFields(database, id);
  if (!fields) throw new Error(`Vaccination ${id}: falta Activity local`);
  const detail = await database.getOptional<Record<string, unknown>>(
    "SELECT * FROM VaccinationDetail WHERE vaccinationId = ? LIMIT 1",
    [id],
  );
  await request(apiUrl, accessToken, "POST", "/vaccinations", {
    ...fields,
    animalIds: [record.animalId],
    vaccineId: detail?.vaccineId,
    date: toDateOnly(record.date) ?? record.date,
    doseAmount: detail?.doseAmount ?? undefined,
    observation: record.observation || undefined,
  });
}

async function uploadWeighting(
  database: CommonPowerSyncDatabase,
  apiUrl: string,
  accessToken: string,
  id: string,
  record: Record<string, unknown>,
) {
  const fields = await loadActivityFields(database, id);
  if (!fields) throw new Error(`Weighting ${id}: falta Activity local`);
  const details = await database.getAll<Record<string, unknown>>(
    "SELECT * FROM WeightingDetail WHERE weightingId = ?",
    [id],
  );
  await request(apiUrl, accessToken, "POST", "/weightings", {
    ...fields,
    date: toDateOnly(record.date) ?? record.date,
    observation: record.observation || undefined,
    records: details.map((d) => ({
      animalId: d.animalId,
      weight: d.weight,
    })),
  });
}

async function uploadBreeding(
  database: CommonPowerSyncDatabase,
  apiUrl: string,
  accessToken: string,
  id: string,
  record: Record<string, unknown>,
) {
  const fields = await loadActivityFields(database, id);
  if (!fields) throw new Error(`Breeding ${id}: falta Activity local`);
  await request(apiUrl, accessToken, "POST", "/breedings/artificial-insemination", {
    ...fields,
    fatherId: record.fatherId,
    motherIds: [record.motherId],
    date: toDateOnly(record.date) ?? record.date,
  });
}

async function uploadReproductive(
  database: CommonPowerSyncDatabase,
  apiUrl: string,
  accessToken: string,
  table: string,
  id: string,
  record: Record<string, unknown>,
) {
  const activityId =
    table === "PregnancyLoss" ? String(record.activityId ?? "") : id;
  const fields = await loadActivityFields(database, activityId);
  if (!fields) throw new Error(`${table} ${id}: falta Activity local`);

  if (table === "Calving") {
    const calves = await database.getAll<Record<string, unknown>>(
      "SELECT * FROM Animal WHERE calvingId = ?",
      [id],
    );
    await request(apiUrl, accessToken, "POST", "/reproductive-records/calvings", {
      ...fields,
      breedingId: record.breedingId,
      date: toDateOnly(record.date) ?? record.date,
      observation: record.observation || undefined,
      corralId: toUuid(
        (await database.getOptional<Record<string, unknown>>(
          "SELECT corralId FROM Activity WHERE id = ?",
          [id],
        ))?.corralId,
      ),
      calves: calves.map((c) => ({
        tag: c.tag,
        name: c.name || undefined,
        gender: c.gender,
        category: c.category || undefined,
        breed: c.breed || undefined,
        color: c.color || undefined,
        observation: c.observation || undefined,
      })),
    });
    return;
  }
  if (table === "PregnancyCheck") {
    await request(apiUrl, accessToken, "POST", "/reproductive-records/pregnancy-checks", {
      ...fields,
      breedingId: record.breedingId,
      date: toDateOnly(record.date) ?? record.date,
      method: record.method,
      diagnosis: record.diagnosis,
      observation: record.observation || undefined,
    });
    return;
  }
  if (table === "PregnancyLoss") {
    await request(apiUrl, accessToken, "POST", "/reproductive-records/pregnancy-losses", {
      ...fields,
      breedingId: record.breedingId,
      date: toDateOnly(record.date) ?? record.date,
      type: record.type,
      probableCause: record.probableCause || undefined,
      observation: record.observation || undefined,
    });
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
    case "Transfer":
      return "/transfers";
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
    name: record.name,
    size: record.size,
    capacity: record.capacity,
  });
}

function toTransferBody(crud: CrudEntry[]) {
  const transfer = crud.find((op) => op.table === "Transfer" && op.op === UpdateType.PUT)!;
  const data = transfer.opData ?? {};
  return {
    id: transfer.id,
    corralToId: toUuid(data.corralToId) ?? null,
    ...compact({
      date: data.date,
      observation: data.observation,
    }),
    details: crud
      .filter((op) => op.table === "TransferDetail" && op.op === UpdateType.PUT)
      .map((op) => ({ id: op.id, animalId: op.opData?.animalId })),
  };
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
    name: record.name,
    size: record.size,
    capacity: record.capacity,
    status: record.status,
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
    (response.status === 404 &&
      (method === "PATCH" || method === "DELETE" || path === "/deaths" || path === "/transfers"))
  ) {
    return response.status;
  }

  const details = await response.text().catch(() => "");
  throw new Error(
    `API ${method} ${path} → ${response.status}${details ? `: ${details}` : ""}`,
  );
}
