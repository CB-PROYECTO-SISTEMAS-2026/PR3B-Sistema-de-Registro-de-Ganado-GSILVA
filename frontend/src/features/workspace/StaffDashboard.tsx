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
    const update = () => setRefresh(value => value + 1);
    window.addEventListener("arreo:activities-changed", update);
    return () => window.removeEventListener("arreo:activities-changed", update);
  }, []);
  const pending = data?.tasks.filter((task) => task.status === "PENDING") ?? [];
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6 md:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-primary">
            <T text="Mi espacio ·" />{" "}
            {translate(roleLabels[user?.role ?? ""]) ??
              translate("Colaborador")}
          </p>
          <h1 className="text-3xl font-semibold">
            <T text="Hola," /> {user?.firstName}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            <T text="Consulta tus tareas asignadas y comparte tus documentos con la administración." />
          </p>
        </div>
        <Button
          variant="outline"
          disabled={loading}
          onClick={() => setRefresh((value) => value + 1)}
        >
          <T text="Actualizar" />
        </Button>
      </header>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 p-4 text-sm text-destructive"
        >
          {translate(error)}
        </p>
      )}
      {loading && (
        <p role="status" className="py-8 text-center text-muted-foreground">
          <T text="Cargando tu información..." />
        </p>
      )}
      {!loading && !error && data && (
        <>
          <section className="grid gap-4 sm:grid-cols-3">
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
                className="rounded-lg border bg-card p-5"
              >
                <metric.icon className="mb-4 h-5 w-5 text-primary" />
                <p className="text-sm text-muted-foreground">{metric.title}</p>
                <p className="mt-2 text-3xl font-semibold">{metric.value}</p>
              </article>
            ))}
          </section>
          {data.tasks.some(task => task.status === "COMPLETED") && <section className="rounded-lg border bg-card p-5"><h2 className="font-semibold">Actividades completadas asignadas a mí</h2><p className="mt-1 text-sm text-muted-foreground">Estas actividades ya tienen un resultado registrado. Si alguna debía quedar pendiente, puedes reabrirla en Actividades.</p>{data.tasks.filter(task => task.status === "COMPLETED").map(task => <Link className="mt-3 block text-sm text-primary" href={`/activities#activity-${task.id}`} key={task.id}>{task.title} · Completada</Link>)}</section>}
          <section className="rounded-lg border bg-card">
            <div className="flex items-center justify-between gap-3 border-b p-5">
              <h2 className="font-semibold">
                <T text="Mis tareas pendientes" />
              </h2>
              <Button
                render={<Link href="/activities" />}
                nativeButton={false}
                variant="outline"
              >
                <T text="Ver actividades" />
              </Button>
            </div>
            {pending.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                <T text="No tienes tareas pendientes asignadas." />
              </p>
            ) : (
              <div className="divide-y">
                {pending.map((task) => (
                  <article key={task.id} className="space-y-2 p-5">
                    <div className="flex flex-wrap justify-between gap-2">
                      <h3 className="font-medium">{task.title}</h3>
                      <span className="text-xs text-muted-foreground">
                        <T text="Prioridad" />{" "}
                        {translate(priorityLabels[task.priority])}
                      </span>
                    </div>
                    {task.description && (
                      <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                        {task.description}
                      </p>
                    )}
                    <p
                      className={`text-xs ${task.expirationDate && task.expirationDate.slice(0, 10) < activityToday() ? "font-medium text-destructive" : "text-muted-foreground"}`}
                    >
                      {task.expirationDate
                        ? `${task.expirationDate.slice(0, 10) < activityToday() ? "Vencida" : "Vence"}: ${task.expirationDate.slice(0, 10)}`
                        : translate("Sin fecha de expiración")}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-card p-5">
        <div>
          <h2 className="font-semibold">
            <T text="Mis reportes de campo" />
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            <T text="Sube, consulta y descarga tus propios archivos." />
          </p>
        </div>
        <Button render={<Link href="/reports" />} nativeButton={false}>
          <FileText />
          <T text="Abrir mis documentos" />
        </Button>
      </section>
    </div>
  );
}
