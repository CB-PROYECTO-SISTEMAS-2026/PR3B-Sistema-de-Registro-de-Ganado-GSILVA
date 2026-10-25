import {
  LogLevels,
  PowerSyncDatabase,
  createConsoleLogger,
} from "@powersync/web";
import { getPowerSyncAccessToken, onPowerSyncAccessTokenChange } from "./access-token";
import { BackendConnector } from "./connector";
import { startDirectUpload } from "./direct-upload";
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
