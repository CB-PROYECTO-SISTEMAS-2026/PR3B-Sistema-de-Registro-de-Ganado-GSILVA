import type { CommonPowerSyncDatabase } from "@powersync/web";
import type { NoveltyRecord } from "@/lib/powersync/schema";
import type { NoveltyType } from "./api";

export async function insertNovelty(
  db: CommonPowerSyncDatabase,
  novelty: NoveltyRecord,
) {
  await db.execute(
    `INSERT INTO Novelty (
      id, title, description, type, location, registerDate, updateDate, userId, ownerId
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      novelty.id,
      novelty.title,
      novelty.description,
      novelty.type,
      novelty.location,
      novelty.registerDate,
      novelty.updateDate,
      novelty.userId,
      novelty.ownerId,
    ],
  );
}

export async function updateNoveltyLocal(
  db: CommonPowerSyncDatabase,
  id: string,
  data: {
    title: string;
    description?: string | null;
    type: NoveltyType;
    location?: string | null;
  },
) {
  await db.execute(
    `UPDATE Novelty
     SET title = ?, description = ?, type = ?, location = ?, updateDate = ?
     WHERE id = ?`,
    [
      data.title,
      data.description ?? null,
      data.type,
      data.location ?? null,
      new Date().toISOString(),
      id,
    ],
  );
}

export async function deleteNoveltyLocal(
  db: CommonPowerSyncDatabase,
  id: string,
) {
  await db.execute("DELETE FROM Novelty WHERE id = ?", [id]);
}
