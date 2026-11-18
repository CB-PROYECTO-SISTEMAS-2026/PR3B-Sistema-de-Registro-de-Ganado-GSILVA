import type { CommonPowerSyncDatabase } from "@powersync/web";

export const MAX_CORRAL_CAPACITY = 1_000;
export const MAX_CORRAL_SIZE = 100;

export function safeCorralCapacity(value: unknown): number | null {
  if (typeof value === "bigint") {
    if (value < BigInt(1) || value > BigInt(MAX_CORRAL_CAPACITY)) return null;
    return Number(value);
  }
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 1 ||
    value > MAX_CORRAL_CAPACITY
  ) {
    return null;
  }
  return value;
}

export function corralCapacityForDisplay(value: unknown): number {
  return safeCorralCapacity(value) ?? 0;
}

export function parseCorralCapacity(value: string): number | null {
  if (!value.trim()) return null;
  return safeCorralCapacity(Number(value));
}

export function parseCorralSize(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed)) return null;
  const size = Number(trimmed);
  return Number.isFinite(size) && size <= MAX_CORRAL_SIZE ? size : null;
}

export function validateCorralForUpload(
  record: Record<string, unknown>,
): Record<string, unknown> {
  const capacity = safeCorralCapacity(record.capacity);
  if (capacity === null) {
    throw new Error(
      "La capacidad local del corral es inválida. Corrígela entre 1 y 1000 para reintentar la sincronización.",
    );
  }
  const name = typeof record.name === "string" ? record.name.trim() : "";
  if (!name) {
    throw new Error(
      "El nombre local del corral está vacío. Corrígelo para reintentar la sincronización.",
    );
  }
  return { ...record, name, capacity };
}

export async function resolveCorralForUpload(
  database: Pick<CommonPowerSyncDatabase, "getOptional">,
  id: string,
  queuedRecord: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const currentRecord = await database.getOptional<Record<string, unknown>>(
    "SELECT * FROM Corral WHERE id = ?",
    [id],
  );
  return validateCorralForUpload({
    ...queuedRecord,
    ...(currentRecord ?? {}),
  });
}
