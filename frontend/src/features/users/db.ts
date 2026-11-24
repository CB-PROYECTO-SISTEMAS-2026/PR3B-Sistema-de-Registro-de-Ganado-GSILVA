import type { CommonPowerSyncDatabase } from "@powersync/web";
import type { UserRecord } from "@/lib/powersync/schema";
import type { StaffUser, UserRole } from "./api";

function toStaffUser(row: UserRecord): StaffUser {
  return {
    id: row.id,
    firstName: row.firstName ?? "",
    secondName: row.secondName,
    lastName: row.lastName ?? "",
    email: row.email ?? "",
    role: (row.role as UserRole) ?? "WORKER",
    status: row.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
  };
}

/** Usuarios de la granja en SQLite (PowerSync), sin password. */
export async function listStaffLocal(
  db: CommonPowerSyncDatabase,
  farmId: string,
): Promise<StaffUser[]> {
  const rows = await db.getAll<UserRecord>(
    `SELECT *
     FROM User
     WHERE id = ? OR userId = ?
     ORDER BY firstName COLLATE NOCASE, lastName COLLATE NOCASE`,
    [farmId, farmId],
  );
  return rows.map(toStaffUser);
}
