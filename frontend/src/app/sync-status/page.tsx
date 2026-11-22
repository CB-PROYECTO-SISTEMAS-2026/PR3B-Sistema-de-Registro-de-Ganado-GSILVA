"use client";

import { PowerSyncContext, useQuery, useStatus } from "@powersync/react";
import { useContext } from "react";
import { T, useT } from "@/i18n/LanguageProvider";
import type {
  AnimalRecord,
  CorralRecord,
  DeathRecord,
} from "@/lib/powersync/schema";

export default function SyncStatusPage() {
  const db = useContext(PowerSyncContext);

  if (!db) {
    return (
      <main className="p-8">
        <p>
          <T text="Inicializando la base local en el navegador…" />
        </p>
      </main>
    );
  }

  return <SyncStatusView />;
}

function SyncStatusView() {
  const translate = useT();
  const status = useStatus();
  const { data: animals } = useQuery<AnimalRecord>("SELECT * FROM Animal");
  const { data: corrals } = useQuery<CorralRecord>("SELECT * FROM Corral");
  const { data: deaths } = useQuery<DeathRecord>("SELECT * FROM Death");

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-8">
      <h1 className="text-2xl font-semibold">
        <T text="Estado PowerSync" />
      </h1>
      <dl className="grid gap-2 text-sm">
        <div>
          <T text="Conectado:" /> {String(status.connected)}
        </div>
        <div>
          <T text="Descargando:" /> {String(status.downloading)}
        </div>
        <div>
          <T text="Subiendo:" /> {String(status.uploading)}
        </div>
        <div>
          <T text="Último sync:" />{" "}
          {status.lastSyncedAt?.toISOString() ?? translate("todavía no")}
        </div>
        {status.downloadError ? (
          <div>
            <T text="Error descarga:" /> {String(status.downloadError)}
          </div>
        ) : null}
        {status.uploadError ? (
          <div>
            <T text="Error subida:" /> {String(status.uploadError)}
          </div>
        ) : null}
      </dl>
      <section>
        <h2 className="mb-2 text-lg font-medium">
          <T text="Corrales locales (" />
          {corrals.length})
        </h2>
        <pre className="overflow-auto rounded bg-black/5 p-3 text-xs">
          {JSON.stringify(corrals, null, 2)}
        </pre>
      </section>
      <section>
        <h2 className="mb-2 text-lg font-medium">
          <T text="Animales locales (" />
          {animals.length})
        </h2>
        <pre className="overflow-auto rounded bg-black/5 p-3 text-xs">
          {JSON.stringify(animals, null, 2)}
        </pre>
      </section>
      <section>
        <h2 className="mb-2 text-lg font-medium">
          <T text="Defunciones locales (" />
          {deaths.length})
        </h2>
        <pre className="overflow-auto rounded bg-black/5 p-3 text-xs">
          {JSON.stringify(deaths, null, 2)}
        </pre>
      </section>
    </main>
  );
}
