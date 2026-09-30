"use client";

import { useEffect, useState } from "react";
import { Activity, Beef, CalendarClock, FileText, Upload, Warehouse } from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { getDashboardSummary, type DashboardSummary } from "@/features/dashboard/api";
import { ApiError } from "@/lib/api/client";

export default function DashboardPage() {
  const { user, token } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (token && user?.role === "OWNER") getDashboardSummary(token).then(setSummary).catch((err) => setError(err instanceof ApiError ? err.message : "No se pudo cargar el tablero")); }, [token, user?.role]);
  const metrics = summary?.metrics;

  if (user?.role === "WORKER" || user?.role === "VETERINARIAN") {
    return <StaffDashboard firstName={user.firstName} />;
  }

  return <div className="mx-auto max-w-6xl space-y-6 p-6"><div><p className="text-sm text-muted-foreground">Resumen administrativo</p><h1 className="text-3xl font-semibold">Bienvenido, {user?.firstName}</h1></div>{error && <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}<div className="grid gap-4 md:grid-cols-3"><Metric icon={Beef} label="Total de animales" value={metrics?.totalAnimals ?? "-"} /><Metric icon={Activity} label="Actividades pendientes" value={metrics?.pendingActivities ?? "-"} /><Metric icon={CalendarClock} label="Tasa de preñez" value={metrics ? `${metrics.pregnancyRate}%` : "-"} /></div><div className="grid gap-6 lg:grid-cols-2"><section className="rounded-xl border bg-card p-5"><div className="mb-4 flex items-center gap-2"><Activity className="h-5 w-5 text-primary" /><h2 className="font-semibold">Mis tareas</h2></div>{summary?.tasks.mine.length ? <div className="space-y-3">{summary.tasks.mine.map((item) => <div key={item.id} className="flex justify-between gap-3 border-b pb-3 text-sm"><span>{item.title}</span><span className="text-muted-foreground">{item.expirationDate ? new Date(item.expirationDate).toLocaleDateString() : "Sin fecha"}</span></div>)}</div> : <p className="text-sm text-muted-foreground">No tienes actividades asignadas.</p>}</section><section className="rounded-xl border bg-card p-5"><div className="mb-4 flex items-center gap-2"><Warehouse className="h-5 w-5 text-primary" /><h2 className="font-semibold">Resumen de corrales</h2></div>{summary?.corrals.length ? <div className="space-y-3">{summary.corrals.slice(0, 6).map((corral) => <div key={corral.id} className="flex justify-between border-b pb-3 text-sm"><span>{corral.nombre}</span><span className="text-muted-foreground">{corral._count.Animal}/{corral.capacidadMaxima} animales</span></div>)}</div> : <p className="text-sm text-muted-foreground">No hay corrales registrados.</p>}</section></div><section className="rounded-xl border bg-card p-5"><h2 className="mb-4 font-semibold">Actividades recientes</h2>{summary?.tasks.all.length ? <div className="grid gap-3 md:grid-cols-2">{summary.tasks.all.map((item) => <div key={item.id} className="rounded-lg bg-muted/40 p-3 text-sm"><p className="font-medium">{item.title}</p><p className="mt-1 text-xs text-muted-foreground">{item.status === "COMPLETED" ? "Completada" : "Pendiente"} · {item.User_Activity_responsibleIdToUser ? `${item.User_Activity_responsibleIdToUser.firstName} ${item.User_Activity_responsibleIdToUser.lastName}` : "Sin responsable"}</p></div>)}</div> : <p className="text-sm text-muted-foreground">Aún no hay actividades recientes.</p>}</section></div>;
}

function Metric({ icon: Icon, label, value }: { icon: typeof Beef; label: string; value: string | number }) { return <div className="rounded-xl border bg-card p-5"><Icon className="mb-4 h-5 w-5 text-primary" /><p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-3xl font-semibold">{value}</p></div>; }

function StaffDashboard({ firstName }: { firstName: string }) {
  return <div className="mx-auto max-w-5xl space-y-7 p-6 md:p-8">
    <header className="space-y-1">
      <p className="text-sm font-medium text-primary">Reportes de campo</p>
      <h1 className="text-3xl font-semibold">Hola, {firstName}</h1>
      <p className="text-sm text-muted-foreground">Registra y consulta los reportes de la granja.</p>
    </header>
    <section className="grid gap-6 lg:grid-cols-[1fr_1.15fr]">
      <div className="space-y-4 rounded-lg border bg-card p-5 md:p-6">
        <div className="flex items-center gap-3"><div className="rounded-md bg-primary/10 p-2 text-primary"><Upload className="h-5 w-5" /></div><div><h2 className="font-semibold">Subir un reporte</h2><p className="text-sm text-muted-foreground">Adjunta un archivo para compartirlo con la administración.</p></div></div>
        <div className="flex min-h-44 flex-col items-center justify-center gap-3 rounded-md border border-dashed bg-muted/30 px-4 text-center">
          <FileText className="h-8 w-8 text-muted-foreground" />
          <div><p className="text-sm font-medium">Carga de reportes próximamente</p><p className="mt-1 text-xs text-muted-foreground">La carga estará disponible en una próxima versión.</p></div>
          <button type="button" disabled className="rounded-md border px-3 py-2 text-sm text-muted-foreground disabled:cursor-not-allowed disabled:opacity-60">Seleccionar archivo</button>
        </div>
        <button type="button" disabled className="h-10 w-full rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground opacity-60 disabled:cursor-not-allowed">Subir reporte</button>
      </div>
      <div className="overflow-hidden rounded-lg border bg-card">
        <div className="flex items-center gap-3 border-b p-5 md:px-6"><FileText className="h-5 w-5 text-primary" /><div><h2 className="font-semibold">Mis reportes</h2><p className="text-sm text-muted-foreground">Archivos registrados en la granja</p></div></div>
        <div className="flex min-h-52 flex-col items-center justify-center px-5 text-center"><FileText className="mb-3 h-8 w-8 text-muted-foreground/60" /><p className="text-sm font-medium">Aún no hay reportes</p><p className="mt-1 max-w-xs text-sm text-muted-foreground">Cuando se habilite la carga, tus reportes aparecerán aquí.</p></div>
      </div>
    </section>
  </div>;
}
