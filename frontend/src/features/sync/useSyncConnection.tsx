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
const POLL_MS = 4000;
const REACHABILITY_FAILS_BEFORE_OFFLINE = 2;
const DOWNLOAD_COMPLETE_HIDE_MS = 900;
const BUSY_SHOW_MS = 280;
const BUSY_HIDE_MS = 700;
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
    return (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "[::1]" ||
      host === "::1"
    );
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

async function probeApi(): Promise<boolean> {
  return probeWithTimeout(async (signal) => {
    // Mismo origen: el SW no manda esto al host de Render (ahí NetworkFirst lanza no-response).
    const response = await fetch(`/api/reachability?_=${Date.now()}`, {
      method: "GET",
      cache: "no-store",
      credentials: "same-origin",
      signal,
    });
    return response.ok;
  });
}

async function probeReachable(): Promise<boolean> {
  const apiOk = await probeApi();
  if (!apiOk) return false;
  // En local el backend responde sin WAN; hay que comprobar internet de verdad.
  if (isLoopbackApi()) return probeInternet();
  return true;
}

function syncStatusEqual(a: SyncStatus | null, b: SyncStatus) {
  if (!a) return false;
  const aFrac = a.downloadProgress?.downloadedFraction;
  const bFrac = b.downloadProgress?.downloadedFraction;
  return (
    a.connected === b.connected &&
    a.downloading === b.downloading &&
    a.uploading === b.uploading &&
    aFrac === bFrac
  );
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
    }, 250);
    return () => window.clearInterval(id);
  }, [active, durationMs]);

  return value;
}

/** Evita que el banner parpadee: solo muestra tras busy sostenido y oculta con histéresis. */
function useDebouncedBusy(busy: boolean) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (busy) {
      if (visible) return;
      const id = window.setTimeout(() => setVisible(true), BUSY_SHOW_MS);
      return () => window.clearTimeout(id);
    }
    if (!visible) return;
    const id = window.setTimeout(() => setVisible(false), BUSY_HIDE_MS);
    return () => window.clearTimeout(id);
  }, [busy, visible]);

  return visible;
}

function useSyncConnectionState(): SyncConnectionState {
  const db = useContext(PowerSyncContext) as CommonPowerSyncDatabase | null;
  const browserOnline = useSyncExternalStore(
    subscribeOnline,
    getOnlineSnapshot,
    getOnlineServerSnapshot,
  );
  const [remoteReachable, setRemoteReachable] = useState(true);
  const reachabilityFails = useRef(0);
  const [psStatus, setPsStatus] = useState<SyncStatus | null>(
    db?.currentStatus ?? null,
  );
  const [pendingUploads, setPendingUploads] = useState(0);
  const [uploadBaseline, setUploadBaseline] = useState<number | null>(null);
  const previousConnected = useRef(false);
  const everConnected = useRef(false);
  const [localHandoff, setLocalHandoff] = useState(false);
  const [reconnectHandoff, setReconnectHandoff] = useState(false);
  const [downloadUiComplete, setDownloadUiComplete] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const ok = await probeReachable();
      if (cancelled) return;
      if (ok) {
        reachabilityFails.current = 0;
        setRemoteReachable(true);
        return;
      }
      reachabilityFails.current += 1;
      if (reachabilityFails.current >= REACHABILITY_FAILS_BEFORE_OFFLINE) {
        setRemoteReachable(false);
      }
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
      statusChanged: (status) => {
        setPsStatus((prev) => (syncStatusEqual(prev, status) ? prev : status));
      },
    });
  }, [db]);

  const rawDownloading = Boolean(psStatus?.downloading);
  const uploading = Boolean(psStatus?.uploading);
  const psConnected = Boolean(psStatus?.connected);
  // PowerSync ya conectado, o el probe same-origin al API. No exigir navigator.onLine:
  // Brave a veces lo deja en false con la red real arriba.
  const connected = remoteReachable || psConnected;

  const downloadFraction = psStatus?.downloadProgress?.downloadedFraction;
  const downloadPct =
    typeof downloadFraction === "number"
      ? Math.min(100, Math.round(downloadFraction * 100))
      : null;
  const downloadLooksComplete =
    rawDownloading && downloadPct != null && downloadPct >= 100;

  // PowerSync a veces deja downloading=true con progreso en 100%.
  useEffect(() => {
    if (!downloadLooksComplete) {
      setDownloadUiComplete(false);
      return;
    }
    const id = window.setTimeout(
      () => setDownloadUiComplete(true),
      DOWNLOAD_COMPLETE_HIDE_MS,
    );
    return () => window.clearTimeout(id);
  }, [downloadLooksComplete]);

  const downloading = rawDownloading && !downloadUiComplete;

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
        setPendingUploads((prev) =>
          prev === stats.count ? prev : stats.count,
        );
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
    const id = window.setInterval(poll, 1200);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [db, uploading]);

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

  const syncBusy =
    localHandoff ||
    downloading ||
    uploading ||
    (reconnectHandoff && pendingUploads > 0) ||
    reconnectHandoff;
  const showProgress = useDebouncedBusy(syncBusy);

  const animDownload = useAnimatedProgress(
    showProgress &&
      (localHandoff || downloading) &&
      downloadPct == null,
    1400,
  );
  const animUpload = useAnimatedProgress(
    showProgress &&
      reconnectHandoff &&
      !downloading &&
      uploadPct == null,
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

    if (showProgress && (localHandoff || downloading)) {
      progressKind = "download";
      progress = downloadPct ?? animDownload;
      label = localHandoff
        ? "Pasando a modo local…"
        : "Sincronizando datos locales…";
    } else if (
      showProgress &&
      (uploading || (reconnectHandoff && pendingUploads > 0))
    ) {
      progressKind = "upload";
      progress = uploadPct ?? animUpload;
      label = "Subiendo cambios al servidor…";
    } else if (showProgress && reconnectHandoff) {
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
    showProgress,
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
    throw new Error(
      "useSyncConnection must be used within SyncConnectionProvider",
    );
  }
  return ctx;
}
