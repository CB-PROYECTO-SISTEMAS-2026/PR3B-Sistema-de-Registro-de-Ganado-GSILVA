"use client";

import { PowerSyncContext } from "@powersync/react";
import type { CommonPowerSyncDatabase } from "@powersync/common";
import { useEffect, useState, type ReactNode } from "react";

export function PowerSyncProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<CommonPowerSyncDatabase | null>(null);

  useEffect(() => {
    let cancelled = false;

    void import("./bootstrap").then(({ getPowerSyncDb }) => {
      if (!cancelled) {
        setDb(getPowerSyncDb());
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  if (!db) {
    return children;
  }

  return (
    <PowerSyncContext.Provider value={db}>{children}</PowerSyncContext.Provider>
  );
}
