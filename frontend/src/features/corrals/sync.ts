import type { CommonPowerSyncDatabase } from "@powersync/web";

export async function hasPendingCorralUpload(
  database: Pick<CommonPowerSyncDatabase, "getCrudTransactions">,
  corralId: string,
) {
  for await (const transaction of database.getCrudTransactions()) {
    if (transaction.crud.some((operation) => operation.table === "Corral" && operation.id === corralId)) {
      return true;
    }
  }
  return false;
}
