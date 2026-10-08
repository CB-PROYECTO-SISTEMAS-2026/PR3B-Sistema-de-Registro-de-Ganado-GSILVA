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

export async function listCorrals(db: CommonPowerSyncDatabase) {
  return db.getAll<CorralRecord>("SELECT * FROM Corral ORDER BY nombre");
}

export async function insertCorral(
  db: CommonPowerSyncDatabase,
  corral: Omit<CorralRecord, "id"> & { id: string },
) {
  await db.execute(
    `INSERT INTO Corral (id, nombre, hectareas, capacidadMaxima, createdAt, updatedAt, userId)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      corral.id,
      corral.nombre,
      corral.hectareas,
      corral.capacidadMaxima,
      corral.createdAt,
      corral.updatedAt,
      corral.userId,
    ],
  );
}

export async function insertAnimal(
  db: CommonPowerSyncDatabase,
  animal: Omit<AnimalRecord, "id"> & { id: string },
) {
  await db.execute(
    `INSERT INTO Animal (
      id, tag, name, gender, color, category, breed, birthDate, observation, status,
      registerDate, updateDate, userId, currentCorralId
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
) {
  const current = await db.getOptional<ActivityRecord>(
    "SELECT * FROM Activity WHERE id = ?",
    [id],
  );
  if (!current) return;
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
      new Date().toISOString(),
      id,
    ],
  );
}

export async function deleteActivityRecord(db: CommonPowerSyncDatabase, id: string) {
  await db.execute("DELETE FROM Activity WHERE id = ?", [id]);
}
