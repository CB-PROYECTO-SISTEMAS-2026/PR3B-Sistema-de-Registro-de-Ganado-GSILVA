"use client";

import { useEffect, useState } from "react";
import { Activity, Beef, CalendarClock, Warehouse } from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { getDashboardSummary, type DashboardSummary } from "@/features/dashboard/api";
import { StaffDashboard } from "@/features/workspace/StaffDashboard";
import { ApiError } from "@/lib/api/client";

export default function DashboardPage() {
  const { user, token } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (token && user?.role === "OWNER") getDashboardSummary(token).then(setSummary).catch((err) => setError(err instanceof ApiError ? err.message : "No se pudo cargar el tablero")); }, [token, user?.role]);
  const metrics = summary?.metrics;

  if (user?.role !== "OWNER") {
    return <StaffDashboard />;
  }

  return <div className="mx-auto max-w-6xl space-y-6 p-6"><div><p className="text-sm text-muted-foreground">Resumen administrativo</p><h1 className="text-3xl font-semibold">Bienvenido, {user?.firstName}</h1></div>{error && <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}<div className="grid gap-4 md:grid-cols-3"><Metric icon={Beef} label="Total de animales" value={metrics?.totalAnimals ?? "-"} /><Metric icon={Activity} label="Actividades pendientes" value={metrics?.pendingActivities ?? "-"} /><Metric icon={CalendarClock} label="Tasa de preñez" value={metrics ? `${metrics.pregnancyRate}%` : "-"} /></div><div className="grid gap-6 lg:grid-cols-2"><section className="rounded-xl border bg-card p-5"><div className="mb-4 flex items-center gap-2"><Activity className="h-5 w-5 text-primary" /><h2 className="font-semibold">Mis tareas</h2></div>{summary?.tasks.mine.length ? <div className="space-y-3">{summary.tasks.mine.map((item) => <div key={item.id} className="flex justify-between gap-3 border-b pb-3 text-sm"><span>{item.title}</span><span className="text-muted-foreground">{item.expirationDate ? new Date(item.expirationDate).toLocaleDateString() : "Sin fecha"}</span></div>)}</div> : <p className="text-sm text-muted-foreground">No tienes actividades asignadas.</p>}</section><section className="rounded-xl border bg-card p-5"><div className="mb-4 flex items-center gap-2"><Warehouse className="h-5 w-5 text-primary" /><h2 className="font-semibold">Resumen de corrales</h2></div>{summary?.corrals.length ? <div className="space-y-3">{summary.corrals.slice(0, 6).map((corral) => <div key={corral.id} className="flex justify-between border-b pb-3 text-sm"><span>{corral.name}</span><span className="text-muted-foreground">{corral._count.Animal}/{corral.capacity} animales</span></div>)}</div> : <p className="text-sm text-muted-foreground">No hay corrales registrados.</p>}</section></div><section className="rounded-xl border bg-card p-5"><h2 className="mb-4 font-semibold">Actividades recientes</h2>{summary?.tasks.all.length ? <div className="grid gap-3 md:grid-cols-2">{summary.tasks.all.map((item) => <div key={item.id} className="rounded-lg bg-muted/40 p-3 text-sm"><p className="font-medium">{item.title}</p><p className="mt-1 text-xs text-muted-foreground">{item.status === "COMPLETED" ? "Completada" : "Pendiente"} · {item.User_Activity_responsibleIdToUser ? `${item.User_Activity_responsibleIdToUser.firstName} ${item.User_Activity_responsibleIdToUser.lastName}` : "Sin responsable"}</p></div>)}</div> : <p className="text-sm text-muted-foreground">Aún no hay actividades recientes.</p>}</section></div>;
}

function Metric({ icon: Icon, label, value }: { icon: typeof Beef; label: string; value: string | number }) { return <div className="rounded-xl border bg-card p-5"><Icon className="mb-4 h-5 w-5 text-primary" /><p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-3xl font-semibold">{value}</p></div>; }
