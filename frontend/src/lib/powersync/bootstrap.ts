import {
  LogLevels,
  PowerSyncDatabase,
  createConsoleLogger,
} from "@powersync/web";
import { BackendConnector } from "./connector";
import { AppSchema } from "./schema";

const logger = createConsoleLogger({ minLevel: LogLevels.debug });

let dbInstance: PowerSyncDatabase | null = null;

export function getPowerSyncDb(): PowerSyncDatabase {
  if (dbInstance) {
    return dbInstance;
  }

  dbInstance = new PowerSyncDatabase({
    database: {
      dbFilename: "powersync-v2.db",
      // Sin `@` en la URL: en App Router `/@powersync` se interpreta como ruta paralela y cuelga.
      worker: "/powersync/worker.js",
      disableSSRWarning: true,
      enableMultiTabs: false,
    },
    schema: AppSchema,
    sync: { worker: "/powersync/worker.js" },
    logger,
  });

  const syncConfigured = Boolean(
    process.env.NEXT_PUBLIC_POWERSYNC_URL?.trim() &&
      process.env.NEXT_PUBLIC_POWERSYNC_TOKEN?.trim(),
  );
  if (syncConfigured) {
    void dbInstance.connect(new BackendConnector());
  }
  return dbInstance;
}
