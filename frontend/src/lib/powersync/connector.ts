import {
  type CommonPowerSyncDatabase,
  type CrudEntry,
  type PowerSyncBackendConnector,
  UpdateType,
} from "@powersync/web";
import { API_URL, ApiError, apiFetch } from "@/lib/api/client";
import { resolveCorralForUpload } from "@/features/corrals/capacity";
import { getPowerSyncAccessToken } from "./access-token";

export class BackendConnector implements PowerSyncBackendConnector {
  async fetchCredentials() {
    const accessToken = getPowerSyncAccessToken();
    if (!accessToken) {
      return null;
    }

    try {
      // apiFetch renueva la sesión ante 401 (mismo camino que el resto de la app).
      const { endpoint, token } = await apiFetch<{
        endpoint: string;
        token: string;
      }>("/auth/powersync-token", { token: accessToken });
      return { endpoint, token };
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        // Sesión inválida: PowerSync espera a un nuevo access token.
        return null;
      }
      if (error instanceof ApiError && error.status === 0) {
        throw new Error(
          "Sin conexión con el servidor. La sincronización se reintentará al recuperar la red.",
        );
      }
      throw error;
    }
  }

  async uploadData(database: CommonPowerSyncDatabase): Promise<void> {
    const transaction = await database.getNextCrudTransaction();
    if (!transaction) {
      return;
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      throw new Error(
        "Sin conexión: la vacuna y demás cambios quedan locales hasta recuperar red.",
      );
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
            op.table === "WeightingDetail" ||
            op.table === "User"
          ) {
            // User es solo lectura (sync); detalles clínicos van con el padre.
            continue;
          }
          // Terneros del parto: van en POST/PATCH de Calving (opData a veces no trae calvingId).
          if (op.table === "Animal" && (await animalBelongsToCalving(database, op.id, record))) {
            continue;
          }

          // Activity cubierta por el registro clínico 1:1 (mismo id).
          if (op.table === "Activity") {
            const covered =
              (await hasClinicalChild(database, op.id)) ||
              clinicalPutInCrud(transaction.crud, op.id);
            if (covered) continue;
          }

          if (op.table === "Vaccination") {
            if (crudDeletesId(transaction.crud, "Vaccination", op.id) ||
                crudDeletesId(transaction.crud, "Activity", op.id)) {
              continue;
            }
            if (
              await batchSiblingPatchedInTransaction(
                database,
                transaction.crud,
                "Vaccination",
                op.id,
                record.batchId,
              )
            ) {
              continue;
            }
            await uploadVaccination(database, apiUrl, accessToken, op.id, record);
            continue;
          }
          if (op.table === "Weighting") {
            if (crudDeletesId(transaction.crud, "Weighting", op.id) ||
                crudDeletesId(transaction.crud, "Activity", op.id)) {
              continue;
            }
            await uploadWeighting(database, apiUrl, accessToken, op.id, record);
            continue;
          }
          if (op.table === "Breeding") {
            if (crudDeletesId(transaction.crud, "Breeding", op.id) ||
                crudDeletesId(transaction.crud, "Activity", op.id)) {
              continue;
            }
            if (
              await batchSiblingPatchedInTransaction(
                database,
                transaction.crud,
                "Breeding",
                op.id,
                record.batchId,
              )
            ) {
              continue;
            }
            await uploadBreeding(database, apiUrl, accessToken, op.id, record);
            continue;
          }
          if (op.table === "Vaccine") {
            try {
              await request(apiUrl, accessToken, "POST", "/vaccinations/vaccines", {
                id: op.id,
                name: record.name,
                dose: record.dose,
                administrationRoute: record.administrationRoute,
                description:
                  typeof record.type === "string" ? record.type : undefined,
              });
            } catch (error) {
              const message = error instanceof Error ? error.message : "";
              // Nombre duplicado: la vacuna ya está en el servidor.
              if (message.includes("→ 409")) {
                console.warn(
                  `Vaccine ${op.id} ya existe en el servidor; se omite el alta local.`,
                );
                continue;
              }
              throw error;
            }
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
          try {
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
          } catch (error) {
            // Cola vieja: Activity genérica falló pero el clínico ya existe / se sube aparte.
            if (
              op.table === "Activity" &&
              ((await hasClinicalChild(database, op.id)) ||
                clinicalPutInCrud(transaction.crud, op.id))
            ) {
              console.warn(
                `Activity ${op.id} POST omitido tras error; queda cubierta por registro clínico.`,
                error,
              );
              continue;
            }
            const message = error instanceof Error ? error.message : String(error);
            // Ternero/animal con fecha futura u otra regla: no bloquear la cola.
            if (op.table === "Animal" && message.includes("→ 400")) {
              console.warn(`Animal ${op.id} POST omitido (validación):`, message);
              continue;
            }
            throw error;
          }
        } else if (op.op === UpdateType.PATCH) {
          if (
            op.table === "VaccinationDetail" ||
            op.table === "WeightingDetail" ||
            op.table === "Vaccine" ||
            op.table === "User"
          ) {
            continue;
          }
          // Activity con clínico 1:1: el POST tipado ya deja COMPLETED.
          // Un PATCH solo-status suele fallar/bloquear la cola si el alta clínica aún no subió.
          if (op.table === "Activity") {
            if (crudDeletesId(transaction.crud, "Activity", op.id)) {
              continue;
            }
            const patchData = op.opData ?? {};
            const meaningfulKeys = Object.keys(patchData).filter(
              (key) => key !== "updateDate",
            );
            const onlyStatus =
              meaningfulKeys.length === 0 ||
              meaningfulKeys.every((key) => key === "status");
            if (onlyStatus && (await hasClinicalChild(database, op.id))) {
              continue;
            }
            try {
              await request(
                apiUrl,
                accessToken,
                "PATCH",
                `/activities/${op.id}`,
                toPatchBody(op.table, patchData),
              );
            } catch (err) {
              console.warn(
                `Activity PATCH ${op.id} omitido para no bloquear sync:`,
                err,
              );
            }
            continue;
          }
          if (op.table === "Vaccination") {
            await uploadClinicalPatch(() =>
              uploadVaccinationUpdate(database, apiUrl, accessToken, op.id),
            );
            continue;
          }
          if (op.table === "Weighting") {
            await uploadClinicalPatch(() =>
              uploadWeightingUpdate(database, apiUrl, accessToken, op.id),
            );
            continue;
          }
          if (op.table === "Breeding") {
            if (crudDeletesId(transaction.crud, "Breeding", op.id) ||
                crudDeletesId(transaction.crud, "Activity", op.id)) {
              continue;
            }
            await uploadClinicalPatch(() =>
              uploadBreedingUpdate(database, apiUrl, accessToken, op.id),
            );
            continue;
          }
          if (
            op.table === "Calving" ||
            op.table === "PregnancyCheck" ||
            op.table === "PregnancyLoss"
          ) {
            await uploadClinicalPatch(() =>
              uploadReproductiveUpdate(
                database,
                apiUrl,
                accessToken,
                op.table,
                op.id,
              ),
            );
            continue;
          }
          if (
            op.table === "Animal" &&
            (await animalBelongsToCalving(database, op.id, record))
          ) {
            continue;
          }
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
          if (
            op.table === "VaccinationDetail" ||
            op.table === "WeightingDetail"
          ) {
            continue;
          }
          if (op.table === "Animal") {
            if (record.calvingId) continue;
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
          } else if (op.table === "Vaccination" || op.table === "Breeding") {
            if (
              await batchSiblingPatchedInTransaction(
                database,
                transaction.crud,
                op.table,
                op.id,
                record.batchId,
              )
            ) {
              continue;
            }
            await request(apiUrl, accessToken, "DELETE", `/activities/${op.id}`);
          } else if (
            op.table === "Weighting" ||
            op.table === "Calving" ||
            op.table === "PregnancyCheck"
          ) {
            await request(apiUrl, accessToken, "DELETE", `/activities/${op.id}`);
          } else if (op.table === "PregnancyLoss") {
            const activityId =
              typeof record.activityId === "string" ? record.activityId : null;
            if (activityId) {
              await request(apiUrl, accessToken, "DELETE", `/activities/${activityId}`);
            }
          } else if (op.table === "User") {
            continue;
          } else {
            await request(apiUrl, accessToken, "DELETE", `${tableToPath(op.table)}/${op.id}`);
          }
        }
      }

      await transaction.complete();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const waitingForNetwork =
        (typeof navigator !== "undefined" && !navigator.onLine) ||
        /Sin conexión|no disponible|Failed to fetch|NetworkError|→ 503|→ 502/i.test(
          message,
        );
      if (waitingForNetwork) {
        console.warn("PowerSync: sync en espera de red.", message);
      } else {
        console.error("PowerSync upload falló; se reintenta", error);
      }
      throw error;
    }
  }
}

async function batchSiblingPatchedInTransaction(
  database: CommonPowerSyncDatabase,
  crud: CrudEntry[],
  table: "Vaccination" | "Breeding",
  id: string,
  batchId: unknown,
) {
  if (typeof batchId !== "string" || !batchId) return false;
  const siblings = await database.getAll<{ id: string }>(
    `SELECT id FROM ${table} WHERE batchId = ?`,
    [batchId],
  );
  const siblingIds = new Set(siblings.map((row) => row.id));
  siblingIds.add(id);
  return crud.some(
    (entry) =>
      entry.table === table &&
      entry.op === UpdateType.PATCH &&
      siblingIds.has(entry.id),
  );
}

function crudDeletesId(
  crud: CrudEntry[],
  table: string,
  id: string,
): boolean {
  return crud.some(
    (entry) =>
      entry.table === table &&
      entry.op === UpdateType.DELETE &&
      entry.id === id,
  );
}

const CLINICAL_PUT_TABLES = new Set([
  "Vaccination",
  "Weighting",
  "Breeding",
  "Calving",
  "PregnancyCheck",
  "PregnancyLoss",
]);

/** Evita POST /activities cuando el clínico viaja en la misma cola CRUD. */
function clinicalPutInCrud(crud: CrudEntry[], activityId: string) {
  return crud.some((entry) => {
    if (entry.op !== UpdateType.PUT) return false;
    if (entry.table === "PregnancyLoss") {
      return String(entry.opData?.activityId ?? "") === activityId;
    }
    return CLINICAL_PUT_TABLES.has(entry.table) && entry.id === activityId;
  });
}

async function animalBelongsToCalving(
  database: CommonPowerSyncDatabase,
  animalId: string,
  record: Record<string, unknown>,
) {
  if (typeof record.calvingId === "string" && record.calvingId) return true;
  const row = await database.getOptional<{ calvingId: string | null }>(
    "SELECT calvingId FROM Animal WHERE id = ?",
    [animalId],
  );
  return Boolean(row?.calvingId);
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

/** Si Activity ya no está en SQLite, armar campos mínimos desde el clínico. */
async function loadActivityFieldsOrFallback(
  database: CommonPowerSyncDatabase,
  id: string,
  fallbackTitle: string,
) {
  const fields = await loadActivityFields(database, id);
  if (fields) return fields;
  return compact({
    id,
    title: fallbackTitle,
    priority: "MEDIUM",
  });
}

/** Fecha límite válida para el API (hoy … 31-dic año actual, zona granja). */
function sanitizeExpirationDate(value: unknown): string | undefined {
  const date = toDateOnly(value);
  if (!date) return undefined;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/La_Paz",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const maximum = `${today.slice(0, 4)}-12-31`;
  if (date < today || date > maximum) return undefined;
  return date;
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
    expirationDate: sanitizeExpirationDate(activity.expirationDate),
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
  const stillThere = await database.getOptional<{ id: string }>(
    "SELECT id FROM Vaccination WHERE id = ?",
    [id],
  );
  if (!stillThere) {
    console.warn(`Vaccination ${id}: ya no existe localmente; se omite upload`);
    return;
  }
  const fields = await loadActivityFieldsOrFallback(
    database,
    id,
    "Vacunación",
  );
  const detail = await database.getOptional<Record<string, unknown>>(
    "SELECT * FROM VaccinationDetail WHERE vaccinationId = ? LIMIT 1",
    [id],
  );
  await request(apiUrl, accessToken, "POST", "/vaccinations", {
    ...fields,
    vaccineId: detail?.vaccineId,
    date: toDateOnly(record.date) ?? record.date,
    observation: record.observation || undefined,
    records: [
      {
        animalId: record.animalId,
        doseAmount: detail?.doseAmount ?? undefined,
      },
    ],
  });
}

async function uploadWeighting(
  database: CommonPowerSyncDatabase,
  apiUrl: string,
  accessToken: string,
  id: string,
  record: Record<string, unknown>,
) {
  const stillThere = await database.getOptional<{ id: string }>(
    "SELECT id FROM Weighting WHERE id = ?",
    [id],
  );
  if (!stillThere) {
    console.warn(`Weighting ${id}: ya no existe localmente; se omite upload`);
    return;
  }
  const fields = await loadActivityFieldsOrFallback(database, id, "Pesaje");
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
  const stillThere = await database.getOptional<{ id: string }>(
    "SELECT id FROM Breeding WHERE id = ?",
    [id],
  );
  if (!stillThere) {
    console.warn(`Breeding ${id}: ya no existe localmente; se omite upload`);
    return;
  }
  const fields = await loadActivityFieldsOrFallback(
    database,
    id,
    "Inseminación",
  );
  if (!record.fatherId || !record.motherId) {
    console.warn(`Breeding ${id}: faltan fatherId/motherId; se omite upload`);
    return;
  }
  await request(apiUrl, accessToken, "POST", "/breedings/artificial-insemination", {
    ...fields,
    fatherId: record.fatherId,
    motherIds: [record.motherId],
    date: toDateOnly(record.date) ?? record.date,
    type: record.type || undefined,
  });
}

async function uploadVaccinationUpdate(
  database: CommonPowerSyncDatabase,
  apiUrl: string,
  accessToken: string,
  id: string,
) {
  const vaccination = await database.getOptional<Record<string, unknown>>(
    "SELECT * FROM Vaccination WHERE id = ?",
    [id],
  );
  if (!vaccination) return;

  const detail = await database.getOptional<Record<string, unknown>>(
    "SELECT * FROM VaccinationDetail WHERE vaccinationId = ? LIMIT 1",
    [id],
  );
  const batchId =
    typeof vaccination.batchId === "string" && vaccination.batchId
      ? vaccination.batchId
      : null;
  const siblings = batchId
    ? await database.getAll<{ animalId: string }>(
        "SELECT animalId FROM Vaccination WHERE batchId = ?",
        [batchId],
      )
    : [{ animalId: String(vaccination.animalId ?? "") }];
  const animalIds = [
    ...new Set(
      siblings
        .map((row) => row.animalId)
        .filter((animalId): animalId is string => Boolean(animalId)),
    ),
  ];
  const vaccineId = detail?.vaccineId ? String(detail.vaccineId) : "";
  const vaccine = vaccineId
    ? await database.getOptional<{ administrationRoute: string | null }>(
        "SELECT administrationRoute FROM Vaccine WHERE id = ?",
        [vaccineId],
      )
    : null;

  await request(apiUrl, accessToken, "PATCH", `/vaccinations/${id}`, {
    date: toDateOnly(vaccination.date) ?? vaccination.date,
    vaccineId,
    animalIds,
    doseAmount: detail?.doseAmount ?? undefined,
    observation: vaccination.observation || undefined,
    administrationRoute: vaccine?.administrationRoute ?? undefined,
  });
}

async function uploadWeightingUpdate(
  database: CommonPowerSyncDatabase,
  apiUrl: string,
  accessToken: string,
  id: string,
) {
  const weighting = await database.getOptional<Record<string, unknown>>(
    "SELECT * FROM Weighting WHERE id = ?",
    [id],
  );
  if (!weighting) return;

  const details = await database.getAll<Record<string, unknown>>(
    "SELECT * FROM WeightingDetail WHERE weightingId = ?",
    [id],
  );
  await request(apiUrl, accessToken, "PATCH", `/weightings/${id}`, {
    date: toDateOnly(weighting.date) ?? weighting.date,
    observation: weighting.observation || undefined,
    records: details.map((d) => ({
      animalId: d.animalId,
      weight: d.weight,
    })),
  });
}

async function earliestBreedingFollowUpDate(
  database: CommonPowerSyncDatabase,
  breedingIds: string[],
): Promise<string | undefined> {
  if (!breedingIds.length) return undefined;
  const placeholders = breedingIds.map(() => "?").join(", ");
  const rows = await database.getAll<{ date: string | null }>(
    `SELECT date FROM Calving WHERE breedingId IN (${placeholders})
     UNION ALL
     SELECT date FROM PregnancyCheck WHERE breedingId IN (${placeholders})
     UNION ALL
     SELECT date FROM PregnancyLoss WHERE breedingId IN (${placeholders})`,
    [...breedingIds, ...breedingIds, ...breedingIds],
  );
  const days = rows
    .map((row) => toDateOnly(row.date))
    .filter((day): day is string => Boolean(day))
    .sort();
  return days[0];
}

async function uploadBreedingUpdate(
  database: CommonPowerSyncDatabase,
  apiUrl: string,
  accessToken: string,
  id: string,
) {
  const breeding = await database.getOptional<Record<string, unknown>>(
    "SELECT * FROM Breeding WHERE id = ?",
    [id],
  );
  if (!breeding) return;

  const batchId =
    typeof breeding.batchId === "string" && breeding.batchId
      ? breeding.batchId
      : null;
  const siblings = batchId
    ? await database.getAll<{ id: string; motherId: string }>(
        "SELECT id, motherId FROM Breeding WHERE batchId = ?",
        [batchId],
      )
    : [
        {
          id,
          motherId: String(breeding.motherId ?? ""),
        },
      ];
  const motherIds = [
    ...new Set(
      siblings
        .map((row) => row.motherId)
        .filter((motherId): motherId is string => Boolean(motherId)),
    ),
  ];
  const siblingIds = siblings.map((row) => row.id);
  let date = toDateOnly(breeding.date) ?? String(breeding.date ?? "");
  const followUpMin = await earliestBreedingFollowUpDate(database, siblingIds);
  // El API rechaza servicio posterior a parto/chequeo/pérdida.
  if (followUpMin && date && date > followUpMin) {
    console.warn(
      `Breeding ${id}: fecha ${date} posterior a seguimiento ${followUpMin}; se ajusta`,
    );
    date = followUpMin;
  }

  await request(
    apiUrl,
    accessToken,
    "PATCH",
    `/breedings/${id}/artificial-insemination`,
    {
      fatherId: breeding.fatherId,
      motherIds,
      date,
      type: breeding.type || undefined,
    },
  );
}

/** No bloquear la cola de sync por reglas de negocio 400 en correcciones clínicas. */
async function uploadClinicalPatch(run: () => Promise<void>) {
  try {
    await run();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes("→ 400")) {
      console.warn("Corrección clínica omitida (regla de negocio):", message);
      return;
    }
    throw err;
  }
}

async function uploadReproductiveUpdate(
  database: CommonPowerSyncDatabase,
  apiUrl: string,
  accessToken: string,
  table: string,
  id: string,
) {
  if (table === "Calving") {
    const calving = await database.getOptional<Record<string, unknown>>(
      "SELECT * FROM Calving WHERE id = ?",
      [id],
    );
    if (!calving) return;
    const calves = await database.getAll<{
      id: string;
      tag: string;
      name: string | null;
      gender: string | null;
    }>("SELECT id, tag, name, gender FROM Animal WHERE calvingId = ?", [id]);
    await request(apiUrl, accessToken, "PATCH", `/reproductive-records/calvings/${id}`, {
      date: toDateOnly(calving.date) ?? calving.date,
      observation: calving.observation || undefined,
      calves: calves.map((calf) => ({
        id: calf.id,
        tag: calf.tag,
        name: calf.name || undefined,
        gender: calf.gender === "FEMALE" ? "FEMALE" : "MALE",
      })),
    });
    return;
  }

  if (table === "PregnancyCheck") {
    const check = await database.getOptional<Record<string, unknown>>(
      "SELECT * FROM PregnancyCheck WHERE id = ?",
      [id],
    );
    if (!check) return;
    await request(
      apiUrl,
      accessToken,
      "PATCH",
      `/reproductive-records/pregnancy-checks/${id}`,
      {
        date: toDateOnly(check.date) ?? check.date,
        method: check.method,
        diagnosis: check.diagnosis,
        observation: check.observation || undefined,
      },
    );
    return;
  }

  if (table === "PregnancyLoss") {
    const loss = await database.getOptional<Record<string, unknown>>(
      "SELECT * FROM PregnancyLoss WHERE id = ?",
      [id],
    );
    if (!loss) return;
    const activityId = String(loss.activityId ?? "");
    if (!activityId) return;
    await request(
      apiUrl,
      accessToken,
      "PATCH",
      `/reproductive-records/pregnancy-losses/${activityId}`,
      {
        date: toDateOnly(loss.date) ?? loss.date,
        type: loss.type,
        probableCause: loss.probableCause || undefined,
        observation: loss.observation || undefined,
      },
    );
  }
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
    case "Novelty":
      return "/novedades";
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
      expirationDate: sanitizeExpirationDate(record.expirationDate),
      responsibleId: toUuid(record.responsibleId),
      animalId: toUuid(record.animalId),
      corralId: toUuid(record.corralId),
    });
  }

  if (table === "Novelty") {
    return compact({
      id: toUuid(record.id) ?? record.id,
      title: record.title,
      description: record.description,
      type: record.type,
      location: record.location,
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
      expirationDate: sanitizeExpirationDate(record.expirationDate),
      responsibleId: toUuid(record.responsibleId),
      animalId: toUuid(record.animalId),
      corralId: toUuid(record.corralId),
    });
  }

  if (table === "Novelty") {
    return changed({
      title: record.title,
      description: record.description,
      type: record.type,
      location: record.location,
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

  let response: Response;
  try {
    response = await fetch(`${apiUrl}${path}`, {
      method,
      headers,
      credentials: "include",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(
      "Sin conexión con el servidor. Los cambios se reintentarán al recuperar la red.",
    );
  }

  if (
    response.ok ||
    response.status === 409 ||
    (response.status === 404 &&
      (method === "PATCH" || method === "DELETE" || path === "/deaths" || path === "/transfers"))
  ) {
    return response.status;
  }

  const details = await response.text().catch(() => "");
  const unavailable =
    response.status === 502 ||
    response.status === 503 ||
    /Base de datos no disponible|Can't reach database server/i.test(details);

  if (unavailable) {
    throw new Error(
      "El servidor no está disponible por ahora. Se reintentará automáticamente.",
    );
  }

  // Incluir status en el mensaje para que uploadClinicalPatch pueda filtrar 400.
  throw new Error(
    `API ${method} ${path} → ${response.status}${details ? `: ${details}` : ""}`,
  );
}
