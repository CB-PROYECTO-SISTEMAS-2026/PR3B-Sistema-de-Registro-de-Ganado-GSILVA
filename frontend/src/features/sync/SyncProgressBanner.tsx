"use client";

import { CloudOff, CloudUpload, Download } from "lucide-react";
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress";
import { T } from "@/i18n/LanguageProvider";
import { useSyncConnection } from "@/features/sync/useSyncConnection";
import { cn } from "cn";

export function SyncProgressBanner() {
  const sync = useSyncConnection();
  const showProgress = sync.progressKind != null && sync.progress != null;
  const showOffline = !showProgress && !sync.connected;

  if (!showProgress && !showOffline) {
    return null;
  }

  if (showProgress) {
    const Icon = sync.progressKind === "upload" ? CloudUpload : Download;
    return (
      <div
        className="sticky top-0 z-20 border-b bg-card/95 px-3 py-2.5 backdrop-blur-sm sm:px-6"
        role="status"
        aria-live="polite"
      >
        <div className="mx-auto flex w-full max-w-3xl items-start gap-3">
          <Icon
            className={cn("mt-0.5 size-4 shrink-0 text-primary")}
            aria-hidden
          />
          <Progress value={sync.progress ?? 0} className="w-full min-w-0 flex-1">
            <ProgressLabel className="text-xs sm:text-sm">
              <T text={sync.label} />
            </ProgressLabel>
            <ProgressValue className="text-xs sm:text-sm" />
          </Progress>
        </div>
      </div>
    );
  }

  return (
    <div
      className="sticky top-0 z-20 border-b border-amber-500/30 bg-amber-500/10 px-3 py-2 sm:px-6"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-2 text-sm text-amber-950 dark:text-amber-100">
        <CloudOff className="size-4 shrink-0" aria-hidden />
        <span>
          <T text="Sin conexión: usando base de datos local." />
        </span>
      </div>
    </div>
  );
}
