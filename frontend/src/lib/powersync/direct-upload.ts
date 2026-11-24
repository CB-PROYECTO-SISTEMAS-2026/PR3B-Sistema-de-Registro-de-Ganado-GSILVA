import type { CommonPowerSyncDatabase } from "@powersync/web";
import { BackendConnector } from "./connector";

const SYNCED_TABLES = [
  "Animal",
  "Corral",
  "Death",
  "Activity",
  "Transfer",
  "TransferDetail",
  "Vaccine",
  "Vaccination",
  "VaccinationDetail",
  "Weighting",
  "WeightingDetail",
  "Breeding",
  "Calving",
  "PregnancyCheck",
  "PregnancyLoss",
  "Novelty",
];
const RETRY_MS = 15_000;

export function startDirectUpload(db: CommonPowerSyncDatabase) {
  const connector = new BackendConnector();
  let running = false;

  async function flush() {
    if (running) return;
    running = true;
    try {
      while (await db.getNextCrudTransaction()) {
        await connector.uploadData(db);
      }
    } catch (error) {
      console.warn("Subida directa pendiente; se reintenta", error);
    } finally {
      running = false;
    }
  }

  db.onChange({ onChange: () => void flush() }, { tables: SYNCED_TABLES, throttleMs: 500 });
  window.addEventListener("online", () => void flush());
  setInterval(() => void flush(), RETRY_MS);
  void flush();
}
