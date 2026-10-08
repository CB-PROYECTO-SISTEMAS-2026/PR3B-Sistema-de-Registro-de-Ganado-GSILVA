import type { CommonPowerSyncDatabase } from "@powersync/web";
import type { AnimalRecord, CorralRecord } from "@/lib/powersync/schema";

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

export async function deleteAnimal(db: CommonPowerSyncDatabase, id: string) {
  await db.execute("DELETE FROM Animal WHERE id = ?", [id]);
}
