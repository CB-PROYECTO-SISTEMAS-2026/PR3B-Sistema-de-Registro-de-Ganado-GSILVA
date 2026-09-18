import {
  type CommonPowerSyncDatabase,
  type PowerSyncBackendConnector,
  UpdateType,
} from "@powersync/web";

export class BackendConnector implements PowerSyncBackendConnector {
  async fetchCredentials() {
    const endpoint = process.env.NEXT_PUBLIC_POWERSYNC_URL;
    const token = process.env.NEXT_PUBLIC_POWERSYNC_TOKEN;

    if (!endpoint || !token) {
      return null;
    }

    return { endpoint, token };
  }

  async uploadData(database: CommonPowerSyncDatabase): Promise<void> {
    const transaction = await database.getNextCrudTransaction();
    if (!transaction) {
      return;
    }

    const apiUrl = process.env.NEXT_PUBLIC_API_URL;
    if (!apiUrl) {
      throw new Error(
        "Upload en cola: falta NEXT_PUBLIC_API_URL y el módulo NestJS /sync. El SDK reintentará.",
      );
    }

    try {
      for (const op of transaction.crud) {
        const record = { ...op.opData, id: op.id };
        const path = tableToPath(op.table);

        if (op.op === UpdateType.PUT) {
          await request(apiUrl, "POST", path, record);
        } else if (op.op === UpdateType.PATCH) {
          await request(apiUrl, "PATCH", `${path}/${op.id}`, op.opData);
        } else if (op.op === UpdateType.DELETE) {
          await request(apiUrl, "DELETE", `${path}/${op.id}`);
        }
      }

      await transaction.complete();
    } catch (error) {
      console.error("PowerSync upload falló; se reintenta", error);
      throw error;
    }
  }
}

function tableToPath(table: string): string {
  switch (table) {
    case "Animal":
      return "/animals";
    case "Corral":
      return "/corrals";
    default:
      throw new Error(`Tabla sin ruta de upload: ${table}`);
  }
}

async function request(
  apiUrl: string,
  method: string,
  path: string,
  body?: unknown,
) {
  const response = await fetch(`${apiUrl}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    throw new Error(`API ${method} ${path} → ${response.status}`);
  }
}
