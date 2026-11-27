"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ClipboardList, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiFetch, ApiError } from "@/lib/api/client";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { activityToday } from "@/features/activities/dates";
import type { Activity } from "@/features/activities/api";
import { roleLabels } from "./access";

interface WorkspaceSummary {
  tasks: Pick<
    Activity,
    | "id"
    | "title"
    | "description"
    | "status"
    | "priority"
    | "category"
    | "expirationDate"
  >[];
  reports: number;
  metrics: { pending: number; completed: number };
}
const priorityLabels = { HIGH: "Alta", MEDIUM: "Media", LOW: "Baja" };

export function StaffDashboard() {
  const translate = useT();
  const { user, token } = useAuth();
  const [data, setData] = useState<WorkspaceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const summary = await apiFetch<WorkspaceSummary>(
          "/dashboard/workspace",
          { token },
        );
        if (!cancelled) setData(summary);
      } catch (err) {
        if (!cancelled)
          setError(
            err instanceof ApiError
              ? err.message
              : "No se pudo cargar tu espacio de trabajo.",
          );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [token, refresh]);
  useEffect(() => {
    const update = () => setRefresh((value) => value + 1);
    window.addEventListener("arreo:activities-changed", update);
    return () => window.removeEventListener("arreo:activities-changed", update);
  }, []);
  const pending = data?.tasks.filter((task) => task.status === "PENDING") ?? [];
  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:space-y-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-4">
        <div className="min-w-0">
          <p className="text-xs text-primary sm:text-sm">
            <T text="Mi espacio ·" />{" "}
            {translate(roleLabels[user?.role ?? ""]) ??
              translate("Colaborador")}
          </p>
          <h1 className="text-lg font-semibold tracking-tight sm:text-xl md:text-2xl">
            <T text="Hola," /> {user?.firstName}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:mt-2 sm:text-sm">
            <T text="Consulta tus tareas asignadas y comparte tus documentos con la administración." />
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="h-8 w-full text-xs sm:text-sm md:w-auto"
          disabled={loading}
          onClick={() => setRefresh((value) => value + 1)}
        >
          <T text="Actualizar" />
        </Button>
      </header>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive sm:p-4"
        >
          {translate(error)}
        </p>
      )}
      {loading && (
        <p role="status" className="py-8 text-center text-sm text-muted-foreground">
          <T text="Cargando tu información..." />
        </p>
      )}
      {!loading && !error && data && (
        <>
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {[
              {
                title: "Mis tareas pendientes",
                value: data.metrics.pending,
                icon: ClipboardList,
              },
              {
                title: "Mis tareas completadas",
                value: data.metrics.completed,
                icon: CheckCircle2,
              },
              { title: "Mis documentos", value: data.reports, icon: FileText },
            ].map((metric) => (
              <article
                key={metric.title}
                className="rounded-lg border bg-card p-3 sm:p-5"
              >
                <metric.icon className="mb-3 h-4 w-4 text-primary sm:mb-4 sm:h-5 sm:w-5" />
                <p className="text-xs text-muted-foreground sm:text-sm">
                  {translate(metric.title)}
                </p>
                <p className="mt-1 text-2xl font-semibold sm:mt-2 sm:text-3xl">
                  {metric.value}
                </p>
              </article>
            ))}
          </section>
          {data.tasks.some((task) => task.status === "COMPLETED") && (
            <section className="rounded-lg border bg-card p-3 sm:p-5">
              <h2 className="text-sm font-semibold sm:text-base">
                <T text="Actividades completadas asignadas a mí" />
              </h2>
              <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                <T text="Estas actividades ya tienen un resultado registrado. Si hay un error en los datos clínicos, puedes corregirlo en Actividades." />
              </p>
              {data.tasks
                .filter((task) => task.status === "COMPLETED")
                .map((task) => (
                  <Link
                    className="mt-3 block break-words text-xs text-primary sm:text-sm"
                    href={`/activities#activity-${task.id}`}
                    key={task.id}
                  >
                    {task.title} · Completada
                  </Link>
                ))}
            </section>
          )}
          <section className="rounded-lg border bg-card">
            <div className="flex flex-col gap-3 border-b p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:p-5">
              <h2 className="text-sm font-semibold sm:text-base">
                <T text="Mis tareas pendientes" />
              </h2>
              <Button
                size="sm"
                className="h-8 w-full text-xs sm:w-auto sm:text-sm"
                render={<Link href="/activities" />}
                nativeButton={false}
                variant="outline"
              >
                <T text="Ver actividades" />
              </Button>
            </div>
            {pending.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground sm:p-8">
                <T text="No tienes tareas pendientes asignadas." />
              </p>
            ) : (
              <div className="divide-y">
                {pending.map((task) => (
                  <article key={task.id} className="space-y-2 p-3 sm:p-5">
                    <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:justify-between sm:gap-2">
                      <h3 className="break-words text-sm font-medium sm:text-base">
                        {task.title}
                      </h3>
                      <span className="shrink-0 text-[11px] text-muted-foreground sm:text-xs">
                        <T text="Prioridad" />{" "}
                        {translate(priorityLabels[task.priority])}
                      </span>
                    </div>
                    {task.description && (
                      <p className="whitespace-pre-wrap text-xs text-muted-foreground sm:text-sm">
                        {task.description}
                      </p>
                    )}
                    <p
                      className={`text-[11px] sm:text-xs ${
                        task.status === "PENDING" &&
                        task.expirationDate &&
                        task.expirationDate.slice(0, 10) < activityToday()
                          ? "font-medium text-destructive"
                          : "text-muted-foreground"
                      }`}
                    >
                      {task.expirationDate
                        ? `${translate(
                            task.status === "PENDING" &&
                              task.expirationDate.slice(0, 10) < activityToday()
                              ? "Vencida"
                              : "Vence",
                          )}: ${task.expirationDate.slice(0, 10)}`
                        : translate("Sin fecha de expiración")}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
      <section className="flex flex-col gap-3 rounded-lg border bg-card p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4 sm:p-5">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold sm:text-base">
            <T text="Mis reportes de campo" />
          </h2>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            <T text="Sube, consulta y descarga tus propios archivos." />
          </p>
        </div>
        <Button
          size="sm"
          className="h-8 w-full text-xs sm:w-auto sm:text-sm"
          render={<Link href="/reports" />}
          nativeButton={false}
        >
          <FileText />
          <T text="Abrir mis documentos" />
        </Button>
      </section>
    </div>
  );
}
