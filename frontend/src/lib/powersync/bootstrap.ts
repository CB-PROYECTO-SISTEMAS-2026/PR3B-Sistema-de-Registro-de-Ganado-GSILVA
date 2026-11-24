import {
  LogLevels,
  PowerSyncDatabase,
  createConsoleLogger,
  type PowerSyncLogger,
} from "@powersync/web";
import { getPowerSyncAccessToken, onPowerSyncAccessTokenChange } from "./access-token";
import { BackendConnector } from "./connector";
import { startDirectUpload } from "./direct-upload";
import { AppSchema } from "./schema";

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

function isTransientNetworkError(error: unknown): boolean {
  return /Sin conexión|no disponible|Failed to fetch|NetworkError|Base de datos no disponible|→\s*50[023]|reintentará|ECONNREFUSED|ETIMEDOUT/i.test(
    errorText(error),
  );
}

const consoleLogger = createConsoleLogger({ minLevel: LogLevels.warn });

/** Baja a warn los fallos de sync esperados sin red / DB caída (evita overlay rojo). */
const logger: PowerSyncLogger = {
  log(record) {
    if (
      record.level >= LogLevels.error &&
      isTransientNetworkError(record.error ?? record.message)
    ) {
      consoleLogger.log({
        ...record,
        level: LogLevels.warn,
        message:
          record.message === "Sync error"
            ? "Sync en espera de red"
            : record.message,
      });
      return;
    }
    consoleLogger.log(record);
  },
};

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

  const syncConfigured = process.env.NEXT_PUBLIC_POWERSYNC_ENABLED === "true";
  if (syncConfigured) {
    const db = dbInstance;
    const connector = new BackendConnector();
    let signedIn = false;
    const sync = (token: string | null) => {
      if (Boolean(token) === signedIn) return;
      signedIn = Boolean(token);
      void (signedIn ? db.connect(connector) : db.disconnect());
    };
    onPowerSyncAccessTokenChange(sync);
    sync(getPowerSyncAccessToken());
  } else {
    startDirectUpload(dbInstance);
  }
  return dbInstance;
}
