"use client";
import { useLocale } from "next-intl";
import { T, useT } from "@/i18n/LanguageProvider";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, Beef, CalendarClock, Warehouse } from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  getDashboardSummary,
  type DashboardSummary,
} from "@/features/dashboard/api";
import { StaffDashboard } from "@/features/workspace/StaffDashboard";
import { ApiError } from "@/lib/api/client";

export default function DashboardPage() {
  const locale = useLocale();
  const translate = useT();
  const { user, token } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [taskView, setTaskView] = useState<"mine" | "created" | "all">("mine");
  useEffect(() => {
    if (token && user?.role === "OWNER")
      getDashboardSummary(token)
        .then(setSummary)
        .catch((err) =>
          setError(
            err instanceof ApiError
              ? err.message
              : "No se pudo cargar el tablero",
          ),
        );
  }, [token, user?.role]);
  const metrics = summary?.metrics;
  const visibleTasks = summary?.tasks[taskView] ?? [];

  if (user?.role !== "OWNER") {
    return <StaffDashboard />;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:space-y-6 sm:px-6 sm:py-8">
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground sm:text-sm">
          <T text="Resumen administrativo" />
        </p>
        <h1 className="text-lg font-semibold tracking-tight sm:text-xl md:text-2xl">
          <T text="Bienvenido," /> {user?.firstName}
        </h1>
      </div>
      {error && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {translate(error)}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <Metric
          icon={Beef}
          label={translate("Animales activos")}
          value={metrics?.totalAnimals ?? "-"}
        />
        <Metric
          icon={Activity}
          label={translate("Actividades pendientes")}
          value={metrics?.pendingActivities ?? "-"}
        />
        <Metric
          icon={CalendarClock}
          label={translate("Tasa de preñez")}
          value={metrics ? `${metrics.pregnancyRate}%` : "-"}
        />
      </div>
      <p className="text-[11px] text-muted-foreground sm:text-xs">
        El porcentaje de preñez corresponde a diagnósticos positivos entre
        chequeos completados y realizados hasta hoy; no representa la proporción
        actual de hembras gestantes.
      </p>
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <section className="rounded-xl border bg-card p-3 sm:p-5">
          <div className="mb-3 flex items-center gap-2 sm:mb-4">
            <Activity className="h-4 w-4 shrink-0 text-primary sm:h-5 sm:w-5" />
            <h2 className="text-sm font-semibold sm:text-base">
              <T text="Mis tareas" />
            </h2>
          </div>
          <div className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible">
            {(
              [
                ["mine", "Mis tareas"],
                ["created", "Creadas por mí"],
                ["all", "Todas"],
              ] as const
            ).map(([value, label]) => (
              <button
                type="button"
                key={value}
                aria-pressed={taskView === value}
                onClick={() => setTaskView(value)}
                className={`shrink-0 rounded-md border px-2.5 py-1 text-xs sm:px-3 sm:text-sm ${taskView === value ? "bg-primary text-primary-foreground" : ""}`}
              >
                {translate(label)}
              </button>
            ))}
          </div>
          {visibleTasks.length ? (
            <div className="space-y-3">
              {visibleTasks.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-1 border-b pb-3 text-xs sm:flex-row sm:items-start sm:justify-between sm:gap-3 sm:text-sm"
                >
                  <span className="min-w-0 break-words font-medium sm:font-normal">
                    {item.title}
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {item.expirationDate
                      ? new Date(item.expirationDate).toLocaleDateString(locale)
                      : translate("Sin fecha")}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground sm:text-sm">
              No hay actividades en esta vista.
            </p>
          )}
          <Link
            href="/activities"
            className="mt-3 inline-block text-xs text-primary sm:text-sm"
          >
            Ver todas las actividades
          </Link>
        </section>
        <section className="rounded-xl border bg-card p-3 sm:p-5">
          <div className="mb-3 flex items-center gap-2 sm:mb-4">
            <Warehouse className="h-4 w-4 shrink-0 text-primary sm:h-5 sm:w-5" />
            <h2 className="text-sm font-semibold sm:text-base">
              <T text="Resumen de corrales" />
            </h2>
          </div>
          {summary?.corrals.length ? (
            <div className="space-y-3">
              {summary.corrals.slice(0, 6).map((corral) => (
                <div
                  key={corral.id}
                  className="flex items-start justify-between gap-3 border-b pb-3 text-xs sm:text-sm"
                >
                  <span className="min-w-0 truncate font-medium sm:font-normal">
                    {corral.name}
                  </span>
                  <span className="shrink-0 whitespace-nowrap text-muted-foreground">
                    {corral._count.Animal}/{corral.capacity}{" "}
                    <T text="animales" />
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground sm:text-sm">
              <T text="No hay corrales registrados." />
            </p>
          )}
        </section>
      </div>
      <section className="rounded-xl border bg-card p-3 sm:p-5">
        <h2 className="mb-3 text-sm font-semibold sm:mb-4 sm:text-base">
          <T text="Actividades recientes" />
        </h2>
        {summary?.tasks.all.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {summary.tasks.all.map((item) => (
              <div
                key={item.id}
                className="rounded-lg bg-muted/40 p-3 text-xs sm:text-sm"
              >
                <p className="break-words font-medium">{item.title}</p>
                <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">
                  {item.status === "COMPLETED"
                    ? translate("Completada")
                    : item.status === "CANCELLED"
                      ? translate("Cancelada")
                      : translate("Pendiente")}{" "}
                  ·{" "}
                  {item.User_Activity_responsibleIdToUser
                    ? `${item.User_Activity_responsibleIdToUser.firstName} ${item.User_Activity_responsibleIdToUser.lastName}`
                    : translate("Sin responsable")}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground sm:text-sm">
            <T text="Aún no hay actividades recientes." />
          </p>
        )}
      </section>
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Beef;
  label: string;
  value: string | number;
}) {
  const translate = useT();
  return (
    <div className="rounded-xl border bg-card p-3 sm:p-5">
      <Icon className="mb-3 h-4 w-4 text-primary sm:mb-4 sm:h-5 sm:w-5" />
      <p className="truncate text-xs text-muted-foreground sm:text-sm">
        {translate(label)}
      </p>
      <p className="mt-1 text-2xl font-semibold sm:text-3xl">{value}</p>
    </div>
  );
}
