"use client";

import { Badge } from "@/components/ui/badge";
import { T } from "@/i18n/LanguageProvider";
import { useSyncConnection } from "@/features/sync/useSyncConnection";
import { cn } from "cn";

function StatusDot({ className }: { className?: string }) {
  return (
    <span
      data-icon="inline-start"
      className={cn("size-1.5 shrink-0 rounded-full", className)}
      aria-hidden
    />
  );
}

export function SyncConnectionBadge() {
  const sync = useSyncConnection();

  return (
    <div className="flex items-center justify-between gap-3 px-2 py-1.5">
      <span className="text-xs text-muted-foreground">
        <T text="Conexión" />
      </span>
      {sync.online && sync.connected ? (
        <Badge className="bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300">
          <StatusDot className="bg-green-500" />
          <T text={sync.mode === "syncing" ? "Sincronizando" : "Conectado"} />
        </Badge>
      ) : (
        <Badge className="bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300">
          <StatusDot className="bg-red-500" />
          <T text="Desconectado" />
        </Badge>
      )}
    </div>
  );
}
