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
  const id = await upsertCompletedActivity(
    db,
    ownerId,
    "VACCINATION",
    fields,
    { animalId: input.animalId },
    input.existingActivityId,
  );
  await db.execute(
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
  await db.execute(
    `INSERT INTO VaccinationDetail (id, vaccinationId, vaccineId, doseAmount)
     VALUES (?, ?, ?, ?)`,
    [crypto.randomUUID(), id, input.vaccineId, input.doseAmount ?? null],
  );
  return id;
}

export async function saveWeightingOffline(
  db: CommonPowerSyncDatabase,
  ownerId: string,
  fields: ActivityFieldsValue,
  input: {
    date: string;
    observation?: string;
    records: { animalId: string; weight: number }[];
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
  for (const record of input.records) {
    await db.execute(
      `INSERT INTO WeightingDetail (id, weightingId, animalId, weight, date, observation)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [crypto.randomUUID(), id, record.animalId, record.weight, input.date, null],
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
    "PREGNANCY_CHECK",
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
