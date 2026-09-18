import type { PowerSyncDatabase } from "@powersync/web";
import type { AnimalRecord, CorralRecord } from "@/lib/powersync/schema";

export async function listAnimals(db: PowerSyncDatabase) {
  return db.getAll<AnimalRecord>("SELECT * FROM Animal ORDER BY registerDate DESC");
}

export async function listCorrals(db: PowerSyncDatabase) {
  return db.getAll<CorralRecord>("SELECT * FROM Corral ORDER BY name");
}

export async function insertCorral(
  db: PowerSyncDatabase,
  corral: Omit<CorralRecord, "id"> & { id: string },
) {
  await db.execute(
    `INSERT INTO Corral (id, name, size, capacity, status, registerDate, updateDate, userId)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      corral.id,
      corral.name,
      corral.size,
      corral.capacity,
      corral.status,
      corral.registerDate,
      corral.updateDate,
      corral.userId,
    ],
  );
}

export async function insertAnimal(
  db: PowerSyncDatabase,
  animal: Omit<AnimalRecord, "id"> & { id: string },
) {
  await db.execute(
    `INSERT INTO Animal (
      id, tag, name, gender, color, observation, status,
      registerDate, updateDate, userId, currentCorralId
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      animal.id,
      animal.tag,
      animal.name,
      animal.gender,
      animal.color,
      animal.observation,
      animal.status,
      animal.registerDate,
      animal.updateDate,
      animal.userId,
      animal.currentCorralId,
    ],
  );
}
