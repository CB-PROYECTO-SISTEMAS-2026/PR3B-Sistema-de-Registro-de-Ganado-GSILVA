"use client";

import { Activity, BarChart3, Beef, CalendarDays, Download, HeartPulse, TrendingUp } from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { StaffReportsWorkspace } from "@/features/reports/components/StaffReportsWorkspace";

const weeklyActivity = [
  { day: "Lun", value: 42 },
  { day: "Mar", value: 67 },
  { day: "Mié", value: 51 },
  { day: "Jue", value: 82 },
  { day: "Vie", value: 60 },
  { day: "Sáb", value: 74 },
  { day: "Dom", value: 36 },
];

const reportTypes = ["Reproducción", "Producción", "Evolución", "Mortalidad", "Vacunas", "Finanzas", "Ranking del rodeo"];

export default function ReportsPage() {
  const { user } = useAuth();

  if (user?.role === "WORKER" || user?.role === "VETERINARIAN") {
    return <StaffReportsWorkspace />;
  }

  if (user?.role !== "OWNER") return <AdminViewOnly />;

  return <div className="mx-auto max-w-6xl space-y-7 p-6 md:p-8">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-sm font-medium text-primary">Análisis de la granja</p><h1 className="mt-1 text-3xl font-semibold">Reportes</h1><p className="mt-2 text-sm text-muted-foreground">Indicadores para seguir la evolución del rodeo.</p></div>
      <button type="button" disabled className="inline-flex h-10 items-center gap-2 rounded-md border px-4 text-sm font-medium opacity-60 disabled:cursor-not-allowed"><Download className="h-4 w-4" />Exportar reporte</button>
    </header>
    <div className="flex flex-wrap gap-2" aria-label="Categorías de reporte">
      {reportTypes.map((type, index) => <span key={type} className={`rounded-sm border px-3 py-1.5 text-sm ${index === 0 ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground"}`}>{type}</span>)}
    </div>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Metric icon={Beef} label="Animales registrados" value="248" detail="Total del rodeo" />
      <Metric icon={Activity} label="Nacimientos" value="18" detail="En los últimos 30 días" />
      <Metric icon={HeartPulse} label="Vacunación" value="92%" detail="Cobertura sanitaria" />
      <Metric icon={TrendingUp} label="Evolución" value="+8.4%" detail="Respecto al período anterior" />
    </section>
    <section className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
      <div className="rounded-lg border bg-card">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b p-5"><div><h2 className="font-semibold">Actividad semanal</h2><p className="mt-1 text-sm text-muted-foreground">Registros realizados por día</p></div><span className="rounded-sm bg-muted px-2 py-1 text-xs text-muted-foreground">Vista previa</span></div>
        <div className="grid h-64 grid-cols-7 items-end gap-3 px-5 pb-4 pt-7 sm:gap-5">{weeklyActivity.map((item) => <div key={item.day} className="flex h-full flex-col items-center justify-end gap-2"><div className="flex h-full w-full items-end"><div className="w-full rounded-t-sm bg-primary/80" style={{ height: `${item.value}%` }} title={`${item.value} registros`} /></div><span className="text-xs text-muted-foreground">{item.day}</span></div>)}</div>
        <div className="border-t px-5 py-3 text-xs text-muted-foreground">Datos ilustrativos · Período: últimos 7 días</div>
      </div>
      <div className="rounded-lg border bg-card">
        <div className="border-b p-5"><h2 className="font-semibold">Resumen del rodeo</h2><p className="mt-1 text-sm text-muted-foreground">Distribución por categoría</p></div>
        <div className="space-y-5 p-5">{[{ label: "Vacas", count: 112, percent: 45 }, { label: "Terneros", count: 64, percent: 26 }, { label: "Vaquillonas", count: 42, percent: 17 }, { label: "Toros", count: 30, percent: 12 }].map((item) => <div key={item.label}><div className="mb-2 flex justify-between text-sm"><span>{item.label}</span><span className="text-muted-foreground">{item.count} · {item.percent}%</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${item.percent}%` }} /></div></div>)}</div>
        <div className="flex items-center gap-2 border-t px-5 py-3 text-xs text-muted-foreground"><CalendarDays className="h-4 w-4" />Actualizado al cierre del período</div>
      </div>
    </section>
    <div className="flex items-center gap-2 text-xs text-muted-foreground"><BarChart3 className="h-4 w-4" />Los indicadores y gráficos son una vista de demostración.</div>
  </div>;
}

function AdminViewOnly() {
  return <div className="mx-auto max-w-3xl p-6 md:p-8"><h1 className="text-2xl font-semibold">Reportes</h1><p className="mt-2 text-sm text-muted-foreground">Esta vista está disponible para administración.</p></div>;
}

function Metric({ icon: Icon, label, value, detail }: { icon: typeof Beef; label: string; value: string; detail: string }) {
  return <div className="rounded-lg border bg-card p-5"><Icon className="mb-4 h-5 w-5 text-primary" /><p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold">{value}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p></div>;
}
