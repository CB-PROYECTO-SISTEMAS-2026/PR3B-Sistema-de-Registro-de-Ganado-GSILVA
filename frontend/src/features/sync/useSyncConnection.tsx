"use client";

import { PowerSyncContext } from "@powersync/react";
import type { CommonPowerSyncDatabase, SyncStatus } from "@powersync/common";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { API_URL } from "@/lib/api/client";

export type SyncMode = "remote" | "local" | "syncing";

export type SyncConnectionState = {
  ready: boolean;
  online: boolean;
  connected: boolean;
  downloading: boolean;
  uploading: boolean;
  mode: SyncMode;
  progress: number | null;
  progressKind: "download" | "upload" | null;
  label: string;
  pendingUploads: number;
};

const SyncConnectionContext = createContext<SyncConnectionState | null>(null);

const PROBE_MS = 4000;
const POLL_MS = 2000;
const INTERNET_PROBE_URL = "https://www.gstatic.com/generate_204";

function subscribeOnline(onStoreChange: () => void) {
  window.addEventListener("online", onStoreChange);
  window.addEventListener("offline", onStoreChange);
  const connection = (
    navigator as Navigator & { connection?: EventTarget }
  ).connection;
  connection?.addEventListener("change", onStoreChange);
  return () => {
    window.removeEventListener("online", onStoreChange);
    window.removeEventListener("offline", onStoreChange);
    connection?.removeEventListener("change", onStoreChange);
  };
}

function getOnlineSnapshot() {
  return navigator.onLine;
}

function getOnlineServerSnapshot() {
  return false;
}

function isLoopbackApi() {
  try {
    const host = new URL(API_URL).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host === "::1";
  } catch {
    return false;
  }
}

async function probeWithTimeout(run: (signal: AbortSignal) => Promise<boolean>) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), PROBE_MS);
  try {
    return await run(controller.signal);
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

/** no-cors: falla si no hay internet, aunque localhost siga vivo. */
async function probeInternet(): Promise<boolean> {
  return probeWithTimeout(async (signal) => {
    await fetch(`${INTERNET_PROBE_URL}?_=${Date.now()}`, {
      method: "GET",
      mode: "no-cors",
      cache: "no-store",
      signal,
    });
    return true;
  });
}

function isReachableStatus(status: number) {
  // Cualquier respuesta del API (200, 401, 404…) implica que el servidor está vivo.
  // Solo 0 / 5xx se tratan como caída (igual que el probe previo a /health).
  return status > 0 && status < 500;
}

async function probeApi(): Promise<boolean> {
  return probeWithTimeout(async (signal) => {
    // /health es público. Si el backend aún no lo desplegó, un 404 igual prueba que el API responde.
    const response = await fetch(`${API_URL}/health?_=${Date.now()}`, {
      method: "GET",
      cache: "no-store",
      credentials: "omit",
      headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
      signal,
    });
    return isReachableStatus(response.status);
  });
}

async function probeReachable(): Promise<boolean> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return false;
  const apiOk = await probeApi();
  if (!apiOk) return false;
  // En local el backend responde sin WAN; hay que comprobar internet de verdad.
  if (isLoopbackApi()) return probeInternet();
  return true;
}

function useAnimatedProgress(active: boolean, durationMs: number) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!active) {
      setValue(0);
      return;
    }
    const started = Date.now();
    setValue(10);
    const id = window.setInterval(() => {
      const elapsed = Date.now() - started;
      setValue(Math.min(92, 10 + Math.round((elapsed / durationMs) * 82)));
    }, 80);
    return () => window.clearInterval(id);
  }, [active, durationMs]);

  return value;
}

function useSyncConnectionState(): SyncConnectionState {
  const db = useContext(PowerSyncContext) as CommonPowerSyncDatabase | null;
  const browserOnline = useSyncExternalStore(
    subscribeOnline,
    getOnlineSnapshot,
    getOnlineServerSnapshot,
  );
  const [remoteReachable, setRemoteReachable] = useState(false);
  const [psStatus, setPsStatus] = useState<SyncStatus | null>(
    db?.currentStatus ?? null,
  );
  const [pendingUploads, setPendingUploads] = useState(0);
  const [uploadBaseline, setUploadBaseline] = useState<number | null>(null);
  const previousConnected = useRef(false);
  const everConnected = useRef(false);
  const [localHandoff, setLocalHandoff] = useState(false);
  const [reconnectHandoff, setReconnectHandoff] = useState(false);

  useEffect(() => {
    if (!browserOnline) {
      setRemoteReachable(false);
      return;
    }
    let cancelled = false;
    const run = async () => {
      if (!navigator.onLine) {
        if (!cancelled) setRemoteReachable(false);
        return;
      }
      const ok = await probeReachable();
      if (!cancelled) setRemoteReachable(ok);
    };
    void run();
    const id = window.setInterval(run, POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [browserOnline]);

  useEffect(() => {
    if (!db) return;
    setPsStatus(db.currentStatus);
    return db.registerListener({
      statusChanged: (status) => setPsStatus(status),
    });
  }, [db]);

  const downloading = Boolean(psStatus?.downloading);
  const uploading = Boolean(psStatus?.uploading);
  const connected = browserOnline && remoteReachable;

  useEffect(() => {
    const wasConnected = previousConnected.current;
    const hadConnectedBefore = everConnected.current;
    if (connected) everConnected.current = true;
    if (wasConnected && !connected) {
      setLocalHandoff(true);
      setReconnectHandoff(false);
    } else if (!wasConnected && connected && hadConnectedBefore) {
      setReconnectHandoff(true);
      setLocalHandoff(false);
    }
    previousConnected.current = connected;
  }, [connected]);

  useEffect(() => {
    if (!localHandoff) return;
    const id = window.setTimeout(() => setLocalHandoff(false), 1800);
    return () => window.clearTimeout(id);
  }, [localHandoff]);

  useEffect(() => {
    if (!reconnectHandoff) return;
    if (downloading || uploading || pendingUploads > 0) return;
    const id = window.setTimeout(() => setReconnectHandoff(false), 1200);
    return () => window.clearTimeout(id);
  }, [reconnectHandoff, downloading, uploading, pendingUploads]);

  useEffect(() => {
    if (!db) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const stats = await db.getUploadQueueStats();
        if (cancelled) return;
        setPendingUploads(stats.count);
        if (uploading) {
          setUploadBaseline((prev) =>
            prev == null ? Math.max(stats.count, 1) : Math.max(prev, stats.count),
          );
        } else {
          setUploadBaseline(null);
        }
      } catch {
        // ignore
      }
    };
    void poll();
    const id = window.setInterval(poll, 700);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [db, uploading]);

  const downloadFraction = psStatus?.downloadProgress?.downloadedFraction;
  const downloadPct =
    typeof downloadFraction === "number"
      ? Math.min(100, Math.round(downloadFraction * 100))
      : null;

  const uploadPct =
    uploading && uploadBaseline != null && uploadBaseline > 0
      ? Math.min(
          100,
          Math.round(
            (Math.max(0, uploadBaseline - pendingUploads) / uploadBaseline) *
              100,
          ),
        )
      : null;

  const animDownload = useAnimatedProgress(
    (localHandoff || downloading) && downloadPct == null,
    1400,
  );
  const animUpload = useAnimatedProgress(
    reconnectHandoff && !downloading && uploadPct == null,
    1600,
  );

  return useMemo(() => {
    const mode: SyncMode = !connected
      ? "local"
      : downloading || uploading || reconnectHandoff
        ? "syncing"
        : "remote";

    let progress: number | null = null;
    let progressKind: "download" | "upload" | null = null;
    let label = connected
      ? "Conectado a base remota"
      : "Trabajando con base local";

    if (localHandoff || downloading) {
      progressKind = "download";
      progress = downloadPct ?? animDownload;
      label = localHandoff
        ? "Pasando a modo local…"
        : "Sincronizando datos locales…";
    } else if (uploading || (reconnectHandoff && pendingUploads > 0)) {
      progressKind = "upload";
      progress = uploadPct ?? animUpload;
      label = "Subiendo cambios al servidor…";
    } else if (reconnectHandoff) {
      progressKind = "upload";
      progress = animUpload;
      label = "Reconectando con el servidor…";
    }

    return {
      ready: Boolean(db),
      online: browserOnline,
      connected,
      downloading,
      uploading,
      mode,
      progress,
      progressKind,
      label,
      pendingUploads,
    };
  }, [
    db,
    browserOnline,
    connected,
    downloading,
    uploading,
    reconnectHandoff,
    localHandoff,
    downloadPct,
    uploadPct,
    animDownload,
    animUpload,
    pendingUploads,
  ]);
}

export function SyncConnectionProvider({ children }: { children: ReactNode }) {
  const value = useSyncConnectionState();
  return (
    <SyncConnectionContext.Provider value={value}>
      {children}
    </SyncConnectionContext.Provider>
  );
}

export function useSyncConnection(): SyncConnectionState {
  const ctx = useContext(SyncConnectionContext);
  if (!ctx) {
    throw new Error("useSyncConnection must be used within SyncConnectionProvider");
  }
  return ctx;
}
