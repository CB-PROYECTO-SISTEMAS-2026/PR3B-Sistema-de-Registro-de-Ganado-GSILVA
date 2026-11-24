import type { CommonPowerSyncDatabase } from "@powersync/web";
import type {
  ActivityRecord,
  AnimalRecord,
  CorralRecord,
  DeathRecord,
} from "@/lib/powersync/schema";

export async function listAnimals(db: CommonPowerSyncDatabase) {
  return db.getAll<AnimalRecord>("SELECT * FROM Animal ORDER BY registerDate DESC");
}

export async function isTagTaken(
  db: CommonPowerSyncDatabase,
  userId: string,
  tag: string,
  exceptId?: string,
) {
  const row = await db.getOptional<{ id: string }>(
    "SELECT id FROM Animal WHERE userId = ? AND lower(trim(tag)) = lower(trim(?)) AND id != ?",
    [userId, tag, exceptId ?? ""],
  );
  return row !== null;
}

export async function listCorrals(db: CommonPowerSyncDatabase) {
  return db.getAll<CorralRecord>(
    "SELECT * FROM Corral WHERE status IS NULL OR status != 'INACTIVE' ORDER BY name",
  );
}

export async function insertCorral(
  db: CommonPowerSyncDatabase,
  corral: Omit<CorralRecord, "id"> & { id: string },
) {
  await db.execute(
    `INSERT INTO Corral (id, name, size, capacity, status, registerDate, lastUpdate, userId)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      corral.id,
      corral.name,
      corral.size,
      corral.capacity,
      corral.status,
      corral.registerDate,
      corral.lastUpdate,
      corral.userId,
    ],
  );
}

export async function updateCorral(
  db: CommonPowerSyncDatabase,
  id: string,
  corral: { name: string; size: number; capacity: number },
) {
  await db.execute(
    "UPDATE Corral SET name = ?, size = ?, capacity = ?, lastUpdate = ? WHERE id = ?",
    [corral.name, corral.size, corral.capacity, new Date().toISOString(), id],
  );
}

export async function deactivateCorral(db: CommonPowerSyncDatabase, id: string) {
  await db.execute(
    "UPDATE Corral SET status = ?, lastUpdate = ? WHERE id = ?",
    ["INACTIVE", new Date().toISOString(), id],
  );
}

export async function insertAnimal(
  db: CommonPowerSyncDatabase,
  animal: Omit<AnimalRecord, "id" | "calvingId"> & {
    id: string;
    calvingId?: string | null;
  },
) {
  await db.execute(
    `INSERT INTO Animal (
      id, tag, name, gender, color, category, breed, birthDate, observation, status,
      registerDate, updateDate, userId, currentCorralId, calvingId
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      animal.id,
      animal.tag,
      animal.name,
      animal.gender,
      animal.color,
      animal.category,
      animal.breed,
      animal.birthDate,
      animal.observation,
      animal.status,
      animal.registerDate,
      animal.updateDate,
      animal.userId,
      animal.currentCorralId,
      animal.calvingId ?? null,
    ],
  );
}

export async function updateAnimal(
  db: CommonPowerSyncDatabase,
  id: string,
  animal: {
    tag: string;
    name: string | null;
    gender: string;
    color: string | null;
    category: string | null;
    breed: string | null;
    birthDate: string | null;
    observation: string | null;
    status: string;
  },
) {
  await db.execute(
    `UPDATE Animal SET
      tag = ?, name = ?, gender = ?, color = ?, category = ?, breed = ?,
      birthDate = ?, observation = ?, status = ?, updateDate = ?
     WHERE id = ?`,
    [
      animal.tag,
      animal.name,
      animal.gender,
      animal.color,
      animal.category,
      animal.breed,
      animal.birthDate,
      animal.observation,
      animal.status,
      new Date().toISOString(),
      id,
    ],
  );
}

export async function deactivateAnimal(db: CommonPowerSyncDatabase, id: string) {
  await db.execute(
    "UPDATE Animal SET status = ?, updateDate = ? WHERE id = ?",
    ["INACTIVE", new Date().toISOString(), id],
  );
}

export async function registerDeath(
  db: CommonPowerSyncDatabase,
  death: Omit<DeathRecord, "id"> & { id: string },
) {
  const now = new Date().toISOString();
  await db.writeTransaction(async (tx) => {
    await tx.execute(
      `INSERT INTO Death (
        id, animalId, observations, cause, date, registerDate, lastUpdate, userId
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        death.id,
        death.animalId,
        death.observations,
        death.cause,
        death.date,
        death.registerDate ?? now,
        death.lastUpdate ?? now,
        death.userId,
      ],
    );
    await tx.execute(
      "UPDATE Animal SET status = ?, updateDate = ? WHERE id = ?",
      ["DEAD", now, death.animalId],
    );
  });
}

export async function insertActivity(
  db: CommonPowerSyncDatabase,
  activity: Omit<ActivityRecord, "id"> & { id: string },
) {
  await db.execute(
    `INSERT INTO Activity (
      id, title, description, priority, expirationDate, status, category,
      registerDate, updateDate, userId, responsibleId, animalId, corralId
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      activity.id,
      activity.title,
      activity.description,
      activity.priority,
      activity.expirationDate,
      activity.status,
      activity.category,
      activity.registerDate,
      activity.updateDate,
      activity.userId,
      activity.responsibleId,
      activity.animalId,
      activity.corralId,
    ],
  );
}

export async function updateActivityRecord(
  db: CommonPowerSyncDatabase,
  id: string,
  activity: Partial<
    Pick<
      ActivityRecord,
      | "title"
      | "description"
      | "priority"
      | "category"
      | "status"
      | "expirationDate"
      | "responsibleId"
    >
  >,
  /** Si la fila no está en SQLite (solo en caché/API), sembrarla para poder editar offline. */
  seed?: Pick<
    ActivityRecord,
    "status" | "userId" | "registerDate" | "animalId" | "corralId"
  > &
    Partial<Pick<ActivityRecord, "category" | "priority" | "title" | "description" | "expirationDate" | "responsibleId">>,
) {
  const now = new Date().toISOString();
  const current = await db.getOptional<ActivityRecord>(
    "SELECT * FROM Activity WHERE id = ?",
    [id],
  );
  if (!current) {
    if (!seed?.userId) {
      throw new Error(
        "La actividad no está en el dispositivo. Conéctate una vez para sincronizarla y poder editarla offline.",
      );
    }
    await insertActivity(db, {
      id,
      title: activity.title ?? seed.title ?? "Actividad",
      description:
        activity.description === undefined
          ? (seed.description ?? null)
          : activity.description,
      priority: activity.priority ?? seed.priority ?? "MEDIUM",
      category: activity.category ?? seed.category ?? "VACCINATION",
      status: activity.status ?? seed.status ?? "PENDING",
      expirationDate:
        activity.expirationDate === undefined
          ? (seed.expirationDate ?? null)
          : activity.expirationDate,
      registerDate: seed.registerDate || now,
      updateDate: now,
      userId: seed.userId,
      responsibleId:
        activity.responsibleId === undefined
          ? (seed.responsibleId ?? null)
          : activity.responsibleId,
      animalId: seed.animalId ?? null,
      corralId: seed.corralId ?? null,
    });
    return;
  }
  await db.execute(
    `UPDATE Activity SET
      title = ?, description = ?, priority = ?, category = ?, status = ?,
      expirationDate = ?, responsibleId = ?, updateDate = ?
     WHERE id = ?`,
    [
      activity.title ?? current.title,
      activity.description === undefined ? current.description : activity.description,
      activity.priority ?? current.priority,
      activity.category ?? current.category,
      activity.status ?? current.status,
      activity.expirationDate === undefined
        ? current.expirationDate
        : activity.expirationDate,
      activity.responsibleId === undefined
        ? current.responsibleId
        : activity.responsibleId,
      now,
      id,
    ],
  );
}

export async function deleteActivityRecord(db: CommonPowerSyncDatabase, id: string) {
  const loss = await db.getOptional<{ id: string }>(
    "SELECT id FROM PregnancyLoss WHERE activityId = ?",
    [id],
  );
  await db.execute("DELETE FROM VaccinationDetail WHERE vaccinationId = ?", [id]);
  await db.execute("DELETE FROM Vaccination WHERE id = ?", [id]);
  await db.execute("DELETE FROM WeightingDetail WHERE weightingId = ?", [id]);
  await db.execute("DELETE FROM Weighting WHERE id = ?", [id]);
  await db.execute("DELETE FROM Breeding WHERE id = ?", [id]);
  // Parto: eliminar terneros nacidos asociados (mismo criterio que el backend).
  await db.execute("DELETE FROM Animal WHERE calvingId = ?", [id]);
  await db.execute("DELETE FROM Calving WHERE id = ?", [id]);
  await db.execute("DELETE FROM PregnancyCheck WHERE id = ?", [id]);
  if (loss) {
    await db.execute("DELETE FROM PregnancyLoss WHERE id = ?", [loss.id]);
  }
  await db.execute("DELETE FROM Activity WHERE id = ?", [id]);
}

export async function createTransfer(
  db: CommonPowerSyncDatabase,
  transfer: {
    id: string;
    corralToId: string | null;
    date: string;
    observation: string | null;
    userId: string;
    animals: Array<{ id: string; currentCorralId: string | null }>;
  },
) {
  const now = new Date().toISOString();
  await db.writeTransaction(async (tx) => {
    await tx.execute(
      `INSERT INTO Transfer (
        id, observation, date, status, registerDate, updateDate, userId, corralToId
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        transfer.id,
        transfer.observation,
        transfer.date,
        "ACTIVE",
        now,
        now,
        transfer.userId,
        transfer.corralToId,
      ],
    );
    for (const animal of transfer.animals) {
      await tx.execute(
        "INSERT INTO TransferDetail (id, transferId, animalId, corralFromId) VALUES (?, ?, ?, ?)",
        [crypto.randomUUID(), transfer.id, animal.id, animal.currentCorralId],
      );
      await tx.execute(
        "UPDATE Animal SET currentCorralId = ?, updateDate = ? WHERE id = ?",
        [transfer.corralToId, now, animal.id],
      );
    }
  });
}
