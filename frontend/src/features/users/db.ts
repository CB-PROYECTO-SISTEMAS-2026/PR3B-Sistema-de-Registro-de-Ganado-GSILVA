import type { CommonPowerSyncDatabase } from "@powersync/web";
import type { UserRecord } from "@/lib/powersync/schema";
import { listStaff, type StaffUser, type UserRole } from "./api";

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

export function isStaffActive(status: string | null | undefined) {
  return status !== "INACTIVE";
}

function staffCacheKey(farmId: string) {
  return `arreo.staff.cache.${farmId}`;
}

export function readStaffCache(farmId: string): StaffUser[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(staffCacheKey(farmId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StaffUser[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeStaffCache(farmId: string, items: StaffUser[]) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(staffCacheKey(farmId), JSON.stringify(items));
  } catch {
    /* quota / private mode */
  }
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

/**
 * Sembrar usuarios de la API en SQLite para uso offline.
 * El connector ignora uploads de User (solo lectura vía sync).
 */
export async function seedStaffLocal(
  db: CommonPowerSyncDatabase,
  farmId: string,
  staff: StaffUser[],
) {
  const now = new Date().toISOString();
  for (const person of staff) {
    const existing = await db.getOptional<{ id: string }>(
      "SELECT id FROM User WHERE id = ?",
      [person.id],
    );
    if (existing) {
      await db.execute(
        `UPDATE User SET firstName = ?, secondName = ?, lastName = ?, email = ?,
         role = ?, status = ?, userId = ?, updateDate = ? WHERE id = ?`,
        [
          person.firstName,
          person.secondName ?? null,
          person.lastName,
          person.email,
          person.role,
          person.status,
          person.id === farmId ? null : farmId,
          now,
          person.id,
        ],
      );
      continue;
    }
    await db.execute(
      `INSERT INTO User (
        id, firstName, secondName, lastName, email, role, status, userId, registerDate, updateDate
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        person.id,
        person.firstName,
        person.secondName ?? null,
        person.lastName,
        person.email,
        person.role,
        person.status,
        person.id === farmId ? null : farmId,
        now,
        now,
      ],
    );
  }
}

/**
 * Lista completa de la granja: SQLite + caché + API (online).
 * Online rellena caché y SQLite para que offline tenga a todos.
 */
export async function loadFarmStaff(options: {
  db?: CommonPowerSyncDatabase | null;
  token?: string | null;
  farmId: string;
  offline?: boolean;
}): Promise<StaffUser[]> {
  const { farmId } = options;
  const offline =
    options.offline ??
    (typeof navigator !== "undefined" && !navigator.onLine);
  const byId = new Map<string, StaffUser>();

  if (options.db) {
    try {
      for (const person of await listStaffLocal(options.db, farmId)) {
        byId.set(person.id, person);
      }
    } catch {
      /* SQLite vacío o sin esquema User */
    }
  }

  for (const person of readStaffCache(farmId)) {
    if (!byId.has(person.id)) byId.set(person.id, person);
  }

  // Intentar API con token aunque navigator diga offline (falla rápido y cae a caché).
  if (options.token) {
    try {
      const remote = await listStaff(options.token);
      for (const person of remote) byId.set(person.id, person);
      writeStaffCache(farmId, remote);
      if (options.db) {
        try {
          await seedStaffLocal(options.db, farmId, remote);
        } catch {
          /* seed opcional */
        }
      }
    } catch {
      /* sin red / API: quedarse con local + caché */
    }
  }
  void offline;

  return [...byId.values()].sort((a, b) =>
    `${a.firstName} ${a.lastName}`.localeCompare(
      `${b.firstName} ${b.lastName}`,
      "es",
      { sensitivity: "base" },
    ),
  );
}
