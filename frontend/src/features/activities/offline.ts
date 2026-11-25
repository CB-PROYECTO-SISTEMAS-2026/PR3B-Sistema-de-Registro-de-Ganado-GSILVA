import type { CommonPowerSyncDatabase } from "@powersync/web";
import { insertActivity, updateActivityRecord } from "@/features/herd/db";
import type { ActivityFieldsValue } from "./components/ActivityFields";
import { activityFieldsPayload } from "./components/ActivityFields";
import type { ActivityCategory } from "./api";

function nowIso() {
  return new Date().toISOString();
}

function activityBase(
  id: string,
  creatorId: string,
  category: string,
  fields: ActivityFieldsValue,
  extra?: { animalId?: string | null; corralId?: string | null; status?: string },
) {
  const payload = activityFieldsPayload(fields);
  return {
    id,
    title: payload.title,
    description: payload.description ?? null,
    priority: payload.priority,
    expirationDate: payload.expirationDate ?? null,
    status: extra?.status ?? "PENDING",
    category,
    registerDate: nowIso(),
    updateDate: nowIso(),
    // userId = quien registra la tarea (creador), no necesariamente el dueño de la granja
    userId: creatorId,
    responsibleId: payload.responsibleId ?? null,
    animalId: extra?.animalId ?? null,
    corralId: extra?.corralId ?? null,
  };
}

export async function savePendingActivityOffline(
  db: CommonPowerSyncDatabase,
  creatorId: string,
  category: ActivityCategory,
  fields: ActivityFieldsValue,
) {
  const id = crypto.randomUUID();
  await insertActivity(
    db,
    activityBase(id, creatorId, category, fields, { status: "PENDING" }),
  );
  return id;
}

async function upsertCompletedActivity(
  db: CommonPowerSyncDatabase,
  ownerId: string,
  category: string,
  fields: ActivityFieldsValue,
  extra: { animalId?: string | null; corralId?: string | null },
  existingId?: string,
) {
  const id = existingId ?? crypto.randomUUID();
  if (existingId) {
    const payload = activityFieldsPayload(fields);
    await updateActivityRecord(db, id, {
      title: payload.title,
      description: payload.description ?? null,
      priority: payload.priority,
      status: "COMPLETED",
      expirationDate: payload.expirationDate ?? null,
      responsibleId: payload.responsibleId ?? null,
    });
    if (extra.animalId) {
      await db.execute(
        "UPDATE Activity SET animalId = ?, corralId = COALESCE(?, corralId), updateDate = ? WHERE id = ?",
        [extra.animalId, extra.corralId ?? null, nowIso(), id],
      );
    }
  } else {
    await insertActivity(
      db,
      activityBase(id, ownerId, category, fields, {
        ...extra,
        status: "COMPLETED",
      }),
    );
  }
  return id;
}

export async function saveVaccineOffline(
  db: CommonPowerSyncDatabase,
  ownerId: string,
  input: {
    name: string;
    dose?: string | null;
    administrationRoute?: string | null;
    type?: string | null;
    id?: string;
  },
) {
  const name = input.name.trim();
  if (!name) throw new Error("El nombre de la vacuna es obligatorio.");
  const duplicate = await db.getOptional<{ id: string }>(
    `SELECT id FROM Vaccine
     WHERE lower(name) = lower(?)
       AND (status IS NULL OR status = 'ACTIVE')
     LIMIT 1`,
    [name],
  );
  if (duplicate) {
    throw new Error("Ya existe una vacuna con ese nombre");
  }
  const id = input.id ?? crypto.randomUUID();
  const now = nowIso();
  await db.execute(
    `INSERT INTO Vaccine (
       id, name, type, dose, administrationRoute, status, registerDate, updateDate, userId
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      name,
      input.type ?? null,
      input.dose?.trim() || null,
      input.administrationRoute?.trim() || null,
      "ACTIVE",
      now,
      now,
      ownerId,
    ],
  );
  return {
    id,
    name,
    lot: null as string | null,
    dose: input.dose?.trim() || null,
    administrationRoute: input.administrationRoute?.trim() || null,
    description: input.type ?? null,
  };
}

export async function saveVaccinationOffline(
  db: CommonPowerSyncDatabase,
  ownerId: string,
  fields: ActivityFieldsValue,
  input: {
    animalId: string;
    vaccineId: string;
    date: string;
    doseAmount?: number;
    observation?: string;
    existingActivityId?: string;
    batchId?: string;
  },
) {
  // Transacción única: evita que PowerSync suba Activity antes del clínico.
  return db.writeTransaction(async (tx) => {
    const id = await upsertCompletedActivity(
      tx as unknown as CommonPowerSyncDatabase,
      ownerId,
      "VACCINATION",
      fields,
      { animalId: input.animalId },
      input.existingActivityId,
    );
    await tx.execute(
      `INSERT INTO Vaccination (id, observation, date, status, registerDate, updateDate, userId, animalId, batchId)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.observation ?? null,
        input.date,
        "COMPLETED",
        nowIso(),
        nowIso(),
        ownerId,
        input.animalId,
        input.batchId ?? null,
      ],
    );
    await tx.execute(
      `INSERT INTO VaccinationDetail (id, vaccinationId, vaccineId, doseAmount)
       VALUES (?, ?, ?, ?)`,
      [crypto.randomUUID(), id, input.vaccineId, input.doseAmount ?? null],
    );
    return id;
  });
}

export async function saveWeightingOffline(
  db: CommonPowerSyncDatabase,
  ownerId: string,
  fields: ActivityFieldsValue,
  input: {
    date: string;
    observation?: string;
    records: {
      animalId: string;
      weight: number;
      date?: string;
      observation?: string | null;
    }[];
    existingActivityId?: string;
  },
) {
  const id = await upsertCompletedActivity(
    db,
    ownerId,
    "WEIGHING",
    fields,
    {},
    input.existingActivityId,
  );
  // Asegurar COMPLETED aunque el upsert no haya tocado una fila remota stale.
  await db.execute(
    `UPDATE Activity SET status = ?, updateDate = ? WHERE id = ?`,
    ["COMPLETED", nowIso(), id],
  );
  const existingWeighting = await db.getOptional<{ id: string }>(
    "SELECT id FROM Weighting WHERE id = ?",
    [id],
  );
  if (existingWeighting) {
    await db.execute(
      `UPDATE Weighting SET observation = ?, date = ?, status = ?, updateDate = ?, userId = ?
       WHERE id = ?`,
      [
        input.observation ?? null,
        input.date,
        "COMPLETED",
        nowIso(),
        ownerId,
        id,
      ],
    );
    await db.execute("DELETE FROM WeightingDetail WHERE weightingId = ?", [id]);
  } else {
    await db.execute(
      `INSERT INTO Weighting (id, observation, date, status, registerDate, updateDate, userId)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.observation ?? null,
        input.date,
        "COMPLETED",
        nowIso(),
        nowIso(),
        ownerId,
      ],
    );
  }
  for (const record of input.records) {
    await db.execute(
      `INSERT INTO WeightingDetail (id, weightingId, animalId, weight, date, observation)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        crypto.randomUUID(),
        id,
        record.animalId,
        record.weight,
        record.date ?? input.date,
        record.observation ?? null,
      ],
    );
  }
  return id;
}

export async function saveInseminationOffline(
  db: CommonPowerSyncDatabase,
  ownerId: string,
  fields: ActivityFieldsValue,
  input: {
    fatherId: string;
    motherId: string;
    date: string;
    type?: "ARTIFICIAL_INSEMINATION" | "NATURAL_MATING";
    batchId?: string;
    existingActivityId?: string;
  },
) {
  const id = await upsertCompletedActivity(
    db,
    ownerId,
    "INSEMINATION",
    fields,
    { animalId: input.motherId },
    input.existingActivityId,
  );
  const due = new Date(input.date);
  due.setUTCDate(due.getUTCDate() + 283);
  await db.execute(
    `INSERT INTO Breeding (id, type, pregnancyState, date, dueDate, status, registerDate, updateDate, userId, fatherId, motherId, batchId)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.type ?? "ARTIFICIAL_INSEMINATION",
      "SERVICE_RECORDED",
      input.date,
      due.toISOString().slice(0, 10),
      "COMPLETED",
      nowIso(),
      nowIso(),
      ownerId,
      input.fatherId,
      input.motherId,
      input.batchId ?? null,
    ],
  );
  return id;
}

export async function saveCalvingOffline(
  db: CommonPowerSyncDatabase,
  ownerId: string,
  fields: ActivityFieldsValue,
  input: {
    breedingId: string;
    motherId: string;
    date: string;
    corralId?: string;
    observation?: string;
    calves: { tag: string; name?: string; gender: string }[];
    existingActivityId?: string;
  },
) {
  const id = await upsertCompletedActivity(
    db,
    ownerId,
    "CALVING",
    fields,
    { animalId: input.motherId, corralId: input.corralId ?? null },
    input.existingActivityId,
  );
  await db.execute(
    `INSERT INTO Calving (id, date, observation, status, registerDate, updateDate, userId, breedingId)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.date,
      input.observation ?? null,
      "COMPLETED",
      nowIso(),
      nowIso(),
      ownerId,
      input.breedingId,
    ],
  );
  for (const calf of input.calves) {
    await db.execute(
      `INSERT INTO Animal (
        id, tag, name, gender, color, category, breed, birthDate, observation, status,
        registerDate, updateDate, userId, currentCorralId, calvingId
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        crypto.randomUUID(),
        calf.tag,
        calf.name ?? null,
        calf.gender,
        null,
        calf.gender === "FEMALE" ? "TERNERA" : "TERNERO",
        null,
        input.date,
        null,
        "ACTIVE",
        nowIso(),
        nowIso(),
        ownerId,
        input.corralId ?? null,
        id,
      ],
    );
  }
  return id;
}

export async function savePregnancyCheckOffline(
  db: CommonPowerSyncDatabase,
  ownerId: string,
  fields: ActivityFieldsValue,
  input: {
    breedingId: string;
    motherId: string;
    date: string;
    method: string;
    diagnosis: string;
    observation?: string;
    existingActivityId?: string;
  },
) {
  const id = await upsertCompletedActivity(
    db,
    ownerId,
    "PREGNANCY_CHECK",
    fields,
    { animalId: input.motherId },
    input.existingActivityId,
  );
  await db.execute(
    `INSERT INTO PregnancyCheck (id, method, diagnosis, observation, date, registerDate, updateDate, userId, breedingId)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.method,
      input.diagnosis,
      input.observation ?? null,
      input.date,
      nowIso(),
      nowIso(),
      ownerId,
      input.breedingId,
    ],
  );
  await db.execute(
    `UPDATE Breeding SET pregnancyState = ?, updateDate = ? WHERE id = ?`,
    [
      input.diagnosis === "PREGNANT" ? "PREGNANT" : "NOT_PREGNANT",
      nowIso(),
      input.breedingId,
    ],
  );
  return id;
}

export async function savePregnancyLossOffline(
  db: CommonPowerSyncDatabase,
  ownerId: string,
  fields: ActivityFieldsValue,
  input: {
    breedingId: string;
    motherId: string;
    date: string;
    type: string;
    probableCause?: string;
    observation?: string;
    existingActivityId?: string;
  },
) {
  const activityId = await upsertCompletedActivity(
    db,
    ownerId,
    "PREGNANCY_LOSS",
    fields,
    { animalId: input.motherId },
    input.existingActivityId,
  );
  const lossId = crypto.randomUUID();
  await db.execute(
    `INSERT INTO PregnancyLoss (id, type, date, probableCause, observation, status, registerDate, updateDate, userId, breedingId, activityId)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      lossId,
      input.type,
      input.date,
      input.probableCause ?? null,
      input.observation ?? null,
      "COMPLETED",
      nowIso(),
      nowIso(),
      ownerId,
      input.breedingId,
      activityId,
    ],
  );
  await db.execute(
    `UPDATE Breeding SET pregnancyState = ?, updateDate = ? WHERE id = ?`,
    ["LOSS", nowIso(), input.breedingId],
  );
  return activityId;
}

async function loadActivityMeta(db: CommonPowerSyncDatabase, id: string) {
  return db.getOptional<{
    title: string;
    description: string | null;
    priority: string;
    expirationDate: string | null;
    responsibleId: string | null;
    userId: string;
  }>(
    `SELECT title, description, priority, expirationDate, responsibleId, userId
     FROM Activity WHERE id = ?`,
    [id],
  );
}

async function deleteVaccinationLocal(db: CommonPowerSyncDatabase, id: string) {
  await db.execute("DELETE FROM VaccinationDetail WHERE vaccinationId = ?", [id]);
  await db.execute("DELETE FROM Vaccination WHERE id = ?", [id]);
  await db.execute("DELETE FROM Activity WHERE id = ?", [id]);
}

async function deleteBreedingLocal(db: CommonPowerSyncDatabase, id: string) {
  const followUp = await db.getOptional<{ n: number }>(
    `SELECT (
       (SELECT COUNT(*) FROM Calving WHERE breedingId = ?) +
       (SELECT COUNT(*) FROM PregnancyCheck WHERE breedingId = ?) +
       (SELECT COUNT(*) FROM PregnancyLoss WHERE breedingId = ?)
     ) AS n`,
    [id, id, id],
  );
  if ((followUp?.n ?? 0) > 0) {
    throw new Error(
      "No se puede quitar una vaca que ya tiene parto, detección o pérdida registrada",
    );
  }
  await db.execute("DELETE FROM Breeding WHERE id = ?", [id]);
  await db.execute("DELETE FROM Activity WHERE id = ?", [id]);
}

export async function updateVaccinationOffline(
  db: CommonPowerSyncDatabase,
  ownerId: string,
  vaccinationId: string,
  input: {
    date: string;
    vaccineId: string;
    animalIds: string[];
    doseAmount?: number;
    observation?: string;
    administrationRoute?: string;
  },
) {
  const animalIds = [...new Set(input.animalIds)];
  if (!animalIds.length) throw new Error("Agrega al menos un animal a la vacunación.");

  const current = await db.getOptional<{
    id: string;
    animalId: string;
    batchId: string | null;
    userId: string;
  }>("SELECT id, animalId, batchId, userId FROM Vaccination WHERE id = ?", [
    vaccinationId,
  ]);
  if (!current) throw new Error("Registro de vacunación no encontrado");

  const parent = await loadActivityMeta(db, vaccinationId);
  if (!parent) throw new Error("Actividad de vacunación no encontrada");

  if (input.administrationRoute !== undefined) {
    await db.execute(
      "UPDATE Vaccine SET administrationRoute = ?, updateDate = ? WHERE id = ?",
      [input.administrationRoute.trim() || null, nowIso(), input.vaccineId],
    );
  }

  const batchId = current.batchId ?? crypto.randomUUID();
  const siblings = current.batchId
    ? await db.getAll<{ id: string; animalId: string }>(
        "SELECT id, animalId FROM Vaccination WHERE batchId = ?",
        [current.batchId],
      )
    : [{ id: current.id, animalId: current.animalId }];

  const preferredAnimalId = animalIds.includes(current.animalId)
    ? current.animalId
    : animalIds[0];
  const keptIds = new Set<string>([vaccinationId]);
  const observation = input.observation ?? null;
  const doseAmount = input.doseAmount ?? null;

  await db.execute(
    "UPDATE Activity SET animalId = ?, updateDate = ? WHERE id = ?",
    [preferredAnimalId, nowIso(), vaccinationId],
  );
  await db.execute(
    `UPDATE Vaccination
     SET observation = ?, date = ?, updateDate = ?, animalId = ?, batchId = ?
     WHERE id = ?`,
    [observation, input.date, nowIso(), preferredAnimalId, batchId, vaccinationId],
  );
  await db.execute("DELETE FROM VaccinationDetail WHERE vaccinationId = ?", [
    vaccinationId,
  ]);
  await db.execute(
    `INSERT INTO VaccinationDetail (id, vaccinationId, vaccineId, doseAmount)
     VALUES (?, ?, ?, ?)`,
    [crypto.randomUUID(), vaccinationId, input.vaccineId, doseAmount],
  );

  for (const animalId of animalIds) {
    if (animalId === preferredAnimalId) continue;
    const existing = siblings.find(
      (sibling) => sibling.animalId === animalId && sibling.id !== vaccinationId,
    );
    if (existing) {
      keptIds.add(existing.id);
      await db.execute(
        "UPDATE Activity SET animalId = ?, updateDate = ? WHERE id = ?",
        [animalId, nowIso(), existing.id],
      );
      await db.execute(
        `UPDATE Vaccination
         SET observation = ?, date = ?, updateDate = ?, animalId = ?, batchId = ?
         WHERE id = ?`,
        [observation, input.date, nowIso(), animalId, batchId, existing.id],
      );
      await db.execute("DELETE FROM VaccinationDetail WHERE vaccinationId = ?", [
        existing.id,
      ]);
      await db.execute(
        `INSERT INTO VaccinationDetail (id, vaccinationId, vaccineId, doseAmount)
         VALUES (?, ?, ?, ?)`,
        [crypto.randomUUID(), existing.id, input.vaccineId, doseAmount],
      );
      continue;
    }

    const createdId = crypto.randomUUID();
    keptIds.add(createdId);
    await insertActivity(
      db,
      activityBase(createdId, parent.userId || ownerId, "VACCINATION", {
        title: parent.title,
        description: parent.description ?? "",
        priority: (parent.priority as ActivityFieldsValue["priority"]) ?? "MEDIUM",
        expirationDate: parent.expirationDate ?? "",
        responsibleId: parent.responsibleId ?? "",
      }, { animalId, status: "COMPLETED" }),
    );
    await db.execute(
      `INSERT INTO Vaccination (id, observation, date, status, registerDate, updateDate, userId, animalId, batchId)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        createdId,
        observation,
        input.date,
        "COMPLETED",
        nowIso(),
        nowIso(),
        current.userId || ownerId,
        animalId,
        batchId,
      ],
    );
    await db.execute(
      `INSERT INTO VaccinationDetail (id, vaccinationId, vaccineId, doseAmount)
       VALUES (?, ?, ?, ?)`,
      [crypto.randomUUID(), createdId, input.vaccineId, doseAmount],
    );
  }

  for (const sibling of siblings) {
    if (!keptIds.has(sibling.id)) {
      await deleteVaccinationLocal(db, sibling.id);
    }
  }

  return vaccinationId;
}

export async function updateWeightingOffline(
  db: CommonPowerSyncDatabase,
  weightingId: string,
  input: {
    date: string;
    observation?: string;
    records: { animalId: string; weight: number; date?: string; observation?: string | null }[];
  },
) {
  if (!input.records.length) {
    throw new Error("Agrega al menos un animal con peso mayor a cero.");
  }
  await db.execute(
    `UPDATE Weighting SET observation = ?, date = ?, updateDate = ? WHERE id = ?`,
    [input.observation ?? null, input.date, nowIso(), weightingId],
  );
  await db.execute("DELETE FROM WeightingDetail WHERE weightingId = ?", [
    weightingId,
  ]);
  for (const record of input.records) {
    await db.execute(
      `INSERT INTO WeightingDetail (id, weightingId, animalId, weight, date, observation)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        crypto.randomUUID(),
        weightingId,
        record.animalId,
        record.weight,
        record.date ?? input.date,
        record.observation ?? null,
      ],
    );
  }
  await db.execute("UPDATE Activity SET updateDate = ? WHERE id = ?", [
    nowIso(),
    weightingId,
  ]);
  return weightingId;
}

export async function updateInseminationOffline(
  db: CommonPowerSyncDatabase,
  ownerId: string,
  breedingId: string,
  input: {
    fatherId: string;
    motherIds: string[];
    date: string;
    type?: "ARTIFICIAL_INSEMINATION" | "NATURAL_MATING";
    observation?: string;
  },
) {
  const motherIds = [...new Set(input.motherIds)];
  if (!motherIds.length) throw new Error("Selecciona el toro y al menos una vaca.");

  const current = await db.getOptional<{
    id: string;
    motherId: string;
    batchId: string | null;
    userId: string;
  }>("SELECT id, motherId, batchId, userId FROM Breeding WHERE id = ?", [
    breedingId,
  ]);
  if (!current) throw new Error("Inseminación no encontrada");

  const parent = await loadActivityMeta(db, breedingId);
  if (!parent) throw new Error("Actividad de servicio no encontrada");

  const batchId = current.batchId ?? crypto.randomUUID();
  const siblings = current.batchId
    ? await db.getAll<{ id: string; motherId: string }>(
        "SELECT id, motherId FROM Breeding WHERE batchId = ?",
        [current.batchId],
      )
    : [{ id: current.id, motherId: current.motherId }];

  const preferredMotherId = motherIds.includes(current.motherId)
    ? current.motherId
    : motherIds[0];
  const keptIds = new Set<string>([breedingId]);
  const breedingType = input.type ?? "ARTIFICIAL_INSEMINATION";
  const due = new Date(input.date);
  due.setUTCDate(due.getUTCDate() + 283);
  const dueDate = due.toISOString().slice(0, 10);

  await db.execute(
    "UPDATE Activity SET animalId = ?, updateDate = ? WHERE id = ?",
    [preferredMotherId, nowIso(), breedingId],
  );
  await db.execute(
    `UPDATE Breeding
     SET type = ?, date = ?, dueDate = ?, updateDate = ?, fatherId = ?, motherId = ?, batchId = ?
     WHERE id = ?`,
    [
      breedingType,
      input.date,
      dueDate,
      nowIso(),
      input.fatherId,
      preferredMotherId,
      batchId,
      breedingId,
    ],
  );

  for (const motherId of motherIds) {
    if (motherId === preferredMotherId) continue;
    const existing = siblings.find(
      (sibling) => sibling.motherId === motherId && sibling.id !== breedingId,
    );
    if (existing) {
      keptIds.add(existing.id);
      await db.execute(
        "UPDATE Activity SET animalId = ?, updateDate = ? WHERE id = ?",
        [motherId, nowIso(), existing.id],
      );
      await db.execute(
        `UPDATE Breeding
         SET type = ?, date = ?, dueDate = ?, updateDate = ?, fatherId = ?, motherId = ?, batchId = ?
         WHERE id = ?`,
        [
          breedingType,
          input.date,
          dueDate,
          nowIso(),
          input.fatherId,
          motherId,
          batchId,
          existing.id,
        ],
      );
      continue;
    }

    const createdId = crypto.randomUUID();
    keptIds.add(createdId);
    await insertActivity(
      db,
      activityBase(createdId, parent.userId || ownerId, "INSEMINATION", {
        title: parent.title,
        description: parent.description ?? "",
        priority: (parent.priority as ActivityFieldsValue["priority"]) ?? "MEDIUM",
        expirationDate: parent.expirationDate ?? "",
        responsibleId: parent.responsibleId ?? "",
      }, { animalId: motherId, status: "COMPLETED" }),
    );
    await db.execute(
      `INSERT INTO Breeding (id, type, pregnancyState, date, dueDate, status, registerDate, updateDate, userId, fatherId, motherId, batchId)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        createdId,
        breedingType,
        "SERVICE_RECORDED",
        input.date,
        dueDate,
        "COMPLETED",
        nowIso(),
        nowIso(),
        current.userId || ownerId,
        input.fatherId,
        motherId,
        batchId,
      ],
    );
  }

  for (const sibling of siblings) {
    if (!keptIds.has(sibling.id)) {
      await deleteBreedingLocal(db, sibling.id);
    }
  }

  return breedingId;
}

export async function updateCalvingOffline(
  db: CommonPowerSyncDatabase,
  calvingId: string,
  input: {
    date: string;
    observation?: string;
    calves?: { id?: string; tag: string; name?: string; gender: string }[];
    ownerId?: string;
  },
) {
  const meta = await loadActivityMeta(db, calvingId);
  const ownerId = input.ownerId || meta?.userId;
  if (!ownerId) throw new Error("Parto no encontrado");

  await db.execute(
    `UPDATE Calving SET date = ?, observation = ?, updateDate = ? WHERE id = ?`,
    [input.date, input.observation ?? null, nowIso(), calvingId],
  );

  if (input.calves?.length) {
    const existing = await db.getAll<{ id: string }>(
      "SELECT id FROM Animal WHERE calvingId = ?",
      [calvingId],
    );
    const keep = new Set(
      input.calves.map((calf) => calf.id).filter(Boolean) as string[],
    );
    for (const row of existing) {
      if (!keep.has(row.id)) {
        await db.execute("DELETE FROM Animal WHERE id = ?", [row.id]);
      }
    }
    for (const calf of input.calves) {
      const tag = calf.tag.trim();
      const name = calf.name?.trim() || null;
      const category = calf.gender === "FEMALE" ? "TERNERA" : "TERNERO";
      if (calf.id && keep.has(calf.id)) {
        await db.execute(
          `UPDATE Animal
           SET tag = ?, name = ?, gender = ?, category = ?, birthDate = ?, updateDate = ?
           WHERE id = ? AND calvingId = ?`,
          [
            tag,
            name,
            calf.gender,
            category,
            input.date,
            nowIso(),
            calf.id,
            calvingId,
          ],
        );
      } else {
        await db.execute(
          `INSERT INTO Animal (
            id, tag, name, gender, color, category, breed, birthDate, observation, status,
            registerDate, updateDate, userId, currentCorralId, calvingId
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            calf.id ?? crypto.randomUUID(),
            tag,
            name,
            calf.gender,
            null,
            category,
            null,
            input.date,
            null,
            "ACTIVE",
            nowIso(),
            nowIso(),
            ownerId,
            null,
            calvingId,
          ],
        );
      }
    }
  } else {
    await db.execute(
      `UPDATE Animal SET birthDate = ?, updateDate = ? WHERE calvingId = ?`,
      [input.date, nowIso(), calvingId],
    );
  }

  await db.execute("UPDATE Activity SET updateDate = ? WHERE id = ?", [
    nowIso(),
    calvingId,
  ]);
  return calvingId;
}

export async function updatePregnancyCheckOffline(
  db: CommonPowerSyncDatabase,
  checkId: string,
  input: {
    date: string;
    method: string;
    diagnosis: string;
    observation?: string;
  },
) {
  const check = await db.getOptional<{ breedingId: string }>(
    "SELECT breedingId FROM PregnancyCheck WHERE id = ?",
    [checkId],
  );
  if (!check) throw new Error("Detección de preñez no encontrada");

  await db.execute(
    `UPDATE PregnancyCheck
     SET method = ?, diagnosis = ?, observation = ?, date = ?, updateDate = ?
     WHERE id = ?`,
    [
      input.method,
      input.diagnosis,
      input.observation ?? null,
      input.date,
      nowIso(),
      checkId,
    ],
  );
  await db.execute(
    `UPDATE Breeding SET pregnancyState = ?, updateDate = ? WHERE id = ?`,
    [
      input.diagnosis === "PREGNANT" ? "PREGNANT" : "NOT_PREGNANT",
      nowIso(),
      check.breedingId,
    ],
  );
  await db.execute("UPDATE Activity SET updateDate = ? WHERE id = ?", [
    nowIso(),
    checkId,
  ]);
  return checkId;
}

export async function updatePregnancyLossOffline(
  db: CommonPowerSyncDatabase,
  activityId: string,
  input: {
    date: string;
    type: string;
    probableCause?: string;
    observation?: string;
  },
) {
  const loss = await db.getOptional<{ id: string; breedingId: string }>(
    "SELECT id, breedingId FROM PregnancyLoss WHERE activityId = ?",
    [activityId],
  );
  if (!loss) throw new Error("Pérdida de preñez no encontrada");

  await db.execute(
    `UPDATE PregnancyLoss
     SET type = ?, date = ?, probableCause = ?, observation = ?, updateDate = ?
     WHERE id = ?`,
    [
      input.type,
      input.date,
      input.probableCause ?? null,
      input.observation ?? null,
      nowIso(),
      loss.id,
    ],
  );
  await db.execute(
    `UPDATE Breeding SET pregnancyState = ?, updateDate = ? WHERE id = ?`,
    ["LOSS", nowIso(), loss.breedingId],
  );
  await db.execute("UPDATE Activity SET updateDate = ? WHERE id = ?", [
    nowIso(),
    activityId,
  ]);
  return activityId;
}
