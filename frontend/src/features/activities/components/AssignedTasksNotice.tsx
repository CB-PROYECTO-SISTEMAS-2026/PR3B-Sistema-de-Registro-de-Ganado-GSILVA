"use client";
import { useLocale } from "next-intl";
import { T, useT } from "@/i18n/LanguageProvider";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Bell, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { listActivities, type Activity, type ActivityPriority } from "../api";
import { activityToday } from "../dates";
import { useActivities } from "../hooks/useActivities";

const priorities: Record<ActivityPriority, string> = {
  HIGH: "Alta",
  MEDIUM: "Media",
  LOW: "Baja",
};
const priorityOrder: Record<ActivityPriority, number> = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

function mergeMine(remote: Activity[], local: Activity[], userId: string) {
  const byId = new Map<string, Activity>();
  for (const item of remote) {
    if (item.responsibleId === userId) byId.set(item.id, item);
  }
  for (const item of local) {
    if (item.responsibleId !== userId) continue;
    const current = byId.get(item.id);
    byId.set(item.id, current ? { ...current, ...item } : item);
  }
  return Array.from(byId.values()).sort(
    (a, b) =>
      (a.expirationDate?.slice(0, 10) ?? "9999-12-31").localeCompare(
        b.expirationDate?.slice(0, 10) ?? "9999-12-31",
      ) || priorityOrder[a.priority] - priorityOrder[b.priority],
  );
}

export function AssignedTasksNotice() {
  const locale = useLocale();
  const translate = useT();
  const { token, user } = useAuth();
  const [remoteTasks, setRemoteTasks] = useState<Activity[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [view, setView] = useState("PENDING");
  const seen = useRef(new Set<string>());
  const userId = user?.id;
  const { activities: localActivities } = useActivities({
    priority: "",
    category: "",
    mine: "true",
  });

  const tasks = useMemo(
    () => (userId ? mergeMine(remoteTasks, localActivities, userId) : []),
    [remoteTasks, localActivities, userId],
  );
  const pendingCount = tasks.filter((task) => task.status === "PENDING").length;
  const visibleTasks = tasks.filter(
    (task) => view === "ALL" || task.status === view,
  );

  useEffect(() => {
    if (!token || !userId) return;
    let cancelled = false;
    let pending = false;
    const storageKey = `arreo:assigned-tasks:${userId}`;
    try {
      const stored: unknown = JSON.parse(
        sessionStorage.getItem(storageKey) ?? "[]",
      );
      if (Array.isArray(stored)) {
        for (const id of stored)
          if (typeof id === "string") seen.current.add(id);
      }
    } catch {
      /* The notice also works when browser storage is unavailable. */
    }

    async function load() {
      if (pending) return;
      pending = true;
      try {
        const items = await listActivities(token!, { mine: "true" });
        if (cancelled) return;
        setRemoteTasks(items);
        setError(false);
      } catch {
        if (!cancelled) setError(true);
      } finally {
        pending = false;
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 60_000);
    const reload = () => {
      void load();
    };
    window.addEventListener("focus", reload);
    window.addEventListener("online", reload);
    window.addEventListener("arreo:activities-changed", reload);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener("focus", reload);
      window.removeEventListener("online", reload);
      window.removeEventListener("arreo:activities-changed", reload);
    };
  }, [token, userId, refresh]);

  useEffect(() => {
    if (!userId || tasks.length === 0) return;
    const storageKey = `arreo:assigned-tasks:${userId}`;
    const freshPending = tasks.some(
      (item) => item.status === "PENDING" && !seen.current.has(item.id),
    );
    if (!freshPending) return;
    setOpen(true);
    tasks.forEach((item) => seen.current.add(item.id));
    try {
      sessionStorage.setItem(storageKey, JSON.stringify([...seen.current]));
    } catch {
      /* Storage is optional. */
    }
  }, [tasks, userId]);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        onClick={() => {
          setOpen(true);
          setRefresh((value) => value + 1);
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={
          error
            ? translate("Mis tareas: no se pudo actualizar")
            : loading
              ? translate("Mis tareas: cargando")
              : `Mis tareas: ${pendingCount} pendientes`
        }
        title={translate("Mis tareas asignadas")}
        className="relative gap-2"
      >
        <Bell aria-hidden="true" />
        <span className="hidden sm:inline">
          <T text="Mis tareas" />
        </span>
        <span
          className="rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground"
          aria-hidden="true"
        >
          {error ? "!" : loading ? "…" : pendingCount}
        </span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogPopup className="max-h-[85vh] overflow-y-auto border-border bg-card">
          <DialogTitle>
            <T text="Mis tareas asignadas" />
          </DialogTitle>
          <DialogDescription>
            Actividades asignadas a tu nombre y su estado actual. El contador
            muestra solo las pendientes.
          </DialogDescription>
          <div className="mt-4 flex flex-wrap gap-2">
            {(
              [
                ["PENDING", "Pendientes"],
                ["COMPLETED", "Completadas"],
                ["ALL", "Todas"],
              ] as const
            ).map(([value, label]) => (
              <Button
                key={value}
                variant={view === value ? "default" : "outline"}
                onClick={() => setView(value)}
                aria-pressed={view === value}
              >
                {label} (
                {
                  tasks.filter(
                    (task) => value === "ALL" || task.status === value,
                  ).length
                }
                )
              </Button>
            ))}
          </div>
          {!loading &&
            !error &&
            pendingCount === 0 &&
            tasks.some((task) => task.status === "COMPLETED") && (
              <p className="mt-3 text-sm text-muted-foreground">
                Tienes actividades asignadas que ya figuran como completadas.
                Puedes consultarlas en Completadas; si hay un error en el
                registro clínico, usa Corregir registro en Actividades.
              </p>
            )}
          {loading && (
            <p role="status" className="mt-4 text-sm text-muted-foreground">
              <T text="Consultando tus tareas..." />
            </p>
          )}
          {error && (
            <div
              role="alert"
              className="mt-4 rounded-md border border-destructive/40 p-3 text-sm"
            >
              <p>
                <T text="No se pudieron actualizar tus tareas. Comprueba tu conexión." />
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-2"
                onClick={() => setRefresh((value) => value + 1)}
              >
                <RefreshCw aria-hidden="true" />
                <T text="Reintentar" />
              </Button>
            </div>
          )}
          {!loading && !error && visibleTasks.length === 0 && (
            <p className="py-6 text-sm text-muted-foreground">
              No hay tareas en esta vista.
            </p>
          )}
          {visibleTasks.length > 0 && (
            <div className="mt-4 space-y-3">
              {error && (
                <p className="text-xs text-muted-foreground">
                  <T text="Última información disponible:" />
                </p>
              )}
              {visibleTasks.map((task) => {
                const deadline = task.expirationDate?.slice(0, 10);
                const overdue = Boolean(
                  task.status === "PENDING" &&
                    deadline &&
                    deadline < activityToday(),
                );
                return (
                  <article
                    key={task.id}
                    className="space-y-2 rounded-lg border p-4"
                  >
                    <h3 className="break-words font-medium">{task.title}</h3>
                    <p className="text-sm font-semibold">
                      {task.status === "PENDING"
                        ? "Pendiente"
                        : task.status === "COMPLETED"
                          ? "Completada"
                          : "Cancelada"}
                    </p>
                    {task.description && (
                      <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
                        {task.description}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                      <span>
                        <T text="Prioridad:" />{" "}
                        {translate(priorities[task.priority])}
                      </span>
                      <span
                        className={
                          overdue
                            ? "font-medium text-destructive"
                            : "text-muted-foreground"
                        }
                      >
                        {deadline
                          ? `${translate(overdue ? "Vencida" : "Vence")}: ${new Date(`${deadline}T12:00:00`).toLocaleDateString(locale)}`
                          : translate("Sin fecha de expiración")}
                      </span>
                    </div>
                    <Link
                      href={`/activities#activity-${task.id}`}
                      onClick={() => setOpen(false)}
                      className="inline-block text-sm text-primary"
                    >
                      {task.status === "PENDING"
                        ? "Ir a completar actividad"
                        : "Ver actividad"}
                    </Link>
                  </article>
                );
              })}
            </div>
          )}
          <div className="mt-5 flex justify-end gap-2 border-t pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              <T text="Cerrar" />
            </Button>
            <Button
              render={<Link href="/activities" />}
              nativeButton={false}
              onClick={() => setOpen(false)}
            >
              <T text="Ir a actividades" />
            </Button>
          </div>
        </DialogPopup>
      </Dialog>
    </>
  );
}
