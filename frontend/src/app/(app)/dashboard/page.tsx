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
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div>
        <p className="text-sm text-muted-foreground">
          <T text="Resumen administrativo" />
        </p>
        <h1 className="text-3xl font-semibold">
          <T text="Bienvenido," /> {user?.firstName}
        </h1>
      </div>
      {error && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {translate(error)}
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-3">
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
      <p className="text-xs text-muted-foreground">
        El porcentaje de preñez corresponde a diagnósticos positivos entre
        chequeos completados y realizados hasta hoy; no representa la proporción
        actual de hembras gestantes.
      </p>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border bg-card p-5">
          <div className="mb-4 flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            <h2 className="font-semibold">
              <T text="Mis tareas" />
            </h2>
          </div>
          <div className="mb-3 flex flex-wrap gap-2">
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
                className={`rounded-md border px-3 py-1 text-sm ${taskView === value ? "bg-primary text-primary-foreground" : ""}`}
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
                  className="flex justify-between gap-3 border-b pb-3 text-sm"
                >
                  <span>{item.title}</span>
                  <span className="text-muted-foreground">
                    {item.expirationDate
                      ? new Date(item.expirationDate).toLocaleDateString(locale)
                      : translate("Sin fecha")}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No hay actividades en esta vista.
            </p>
          )}
          <Link
            href="/activities"
            className="mt-3 inline-block text-sm text-primary"
          >
            Ver todas las actividades
          </Link>
        </section>
        <section className="rounded-xl border bg-card p-5">
          <div className="mb-4 flex items-center gap-2">
            <Warehouse className="h-5 w-5 text-primary" />
            <h2 className="font-semibold">
              <T text="Resumen de corrales" />
            </h2>
          </div>
          {summary?.corrals.length ? (
            <div className="space-y-3">
              {summary.corrals.slice(0, 6).map((corral) => (
                <div
                  key={corral.id}
                  className="flex justify-between border-b pb-3 text-sm"
                >
                  <span>{corral.name}</span>
                  <span className="text-muted-foreground">
                    {corral._count.Animal}/{corral.capacity}{" "}
                    <T text="animales" />
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              <T text="No hay corrales registrados." />
            </p>
          )}
        </section>
      </div>
      <section className="rounded-xl border bg-card p-5">
        <h2 className="mb-4 font-semibold">
          <T text="Actividades recientes" />
        </h2>
        {summary?.tasks.all.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {summary.tasks.all.map((item) => (
              <div key={item.id} className="rounded-lg bg-muted/40 p-3 text-sm">
                <p className="font-medium">{item.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">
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
          <p className="text-sm text-muted-foreground">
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
    <div className="rounded-xl border bg-card p-5">
      <Icon className="mb-4 h-5 w-5 text-primary" />
      <p className="text-sm text-muted-foreground">{translate(label)}</p>
      <p className="mt-1 text-3xl font-semibold">{value}</p>
    </div>
  );
}
