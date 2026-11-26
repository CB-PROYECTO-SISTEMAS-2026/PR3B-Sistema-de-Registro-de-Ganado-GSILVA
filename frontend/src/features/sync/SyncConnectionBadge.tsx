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
  const onlineRemote = sync.online && sync.connected;
  const statusLabel =
    sync.mode === "syncing"
      ? "Sincronizando"
      : onlineRemote
        ? "Base remota"
        : "Base local";

  return (
    <div className="space-y-1.5 px-2 py-1.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">
          <T text="Conexión" />
        </span>
        {onlineRemote ? (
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
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">
          <T text="Base de datos" />
        </span>
        <Badge
          variant="outline"
          className={cn(
            "font-normal",
            sync.mode === "syncing"
              ? "border-amber-500/40 text-amber-700 dark:text-amber-300"
              : onlineRemote
                ? "border-green-500/40 text-green-700 dark:text-green-300"
                : "border-red-500/40 text-red-700 dark:text-red-300",
          )}
        >
          <T text={statusLabel} />
        </Badge>
      </div>
    </div>
  );
}
