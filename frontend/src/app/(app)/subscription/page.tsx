"use client";
import { useState } from "react";
import { Check, CircleHelp, CreditCard, ShieldCheck, Users, Warehouse, X } from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";

type BillingPeriod = "month" | "year";

type Plan = { name: string; summary: string; monthPrice: number; yearPrice: number; features: { label: string; included: boolean }[] };

const plans: Plan[] = [
  { name: "Esencial", summary: "Para el pequeño productor que empieza a organizar su operación.", monthPrice: 0, yearPrice: 0, features: [
    { label: "Hasta 50 animales", included: true },
    { label: "1 usuario", included: true },
    { label: "Hasta 5 corrales", included: true },
    { label: "Registro de animales y actividades", included: true },
    { label: "Asistente IA: 20 mensajes/mes", included: true },
    { label: "Sanidad básica", included: true },
    { label: "Resumen básico", included: true },
    { label: "Modo offline", included: false },
    { label: "Reproducción", included: false },
    { label: "Asignación de tareas", included: false },
    { label: "Finanzas", included: false },
  ] },
  { name: "Productor", summary: "Para la granja familiar en crecimiento.", monthPrice: 9, yearPrice: 90, features: [
    { label: "Hasta 300 animales", included: true },
    { label: "Hasta 3 usuarios", included: true },
    { label: "Hasta 20 corrales", included: true },
    { label: "Registro de animales y actividades", included: true },
    { label: "Asistente IA: 100 mensajes/mes", included: true },
    { label: "Modo offline", included: true },
    { label: "Sanidad completa", included: true },
    { label: "Reportes estándar", included: true },
    { label: "Reproducción", included: true },
    { label: "Asignación de tareas", included: true },
    { label: "Finanzas", included: false },
  ] },
  { name: "Estancia", summary: "Para estancias medianas con equipo de trabajo.", monthPrice: 25, yearPrice: 250, features: [
    { label: "Hasta 1.500 animales", included: true },
    { label: "Hasta 10 usuarios", included: true },
    { label: "Hasta 60 corrales", included: true },
    { label: "Registro de animales y actividades", included: true },
    { label: "Asistente IA: 500 mensajes/mes", included: true },
    { label: "Modo offline", included: true },
    { label: "Sanidad completa", included: true },
    { label: "Reportes avanzados y exportación", included: true },
    { label: "Reproducción", included: true },
    { label: "Asignación de tareas", included: true },
    { label: "Finanzas: ventas y compras", included: true },
    { label: "Soporte prioritario", included: true },
  ] },
  { name: "Empresa Ganadera", summary: "Para empresas con varias estancias o asociaciones.", monthPrice: 59, yearPrice: 590, features: [
    { label: "Animales ilimitados", included: true },
    { label: "Usuarios ilimitados", included: true },
    { label: "Corrales ilimitados", included: true },
    { label: "Registro de animales y actividades", included: true },
    { label: "Asistente IA: 2.000 mensajes/mes", included: true },
    { label: "Modo offline", included: true },
    { label: "Sanidad completa", included: true },
    { label: "Reportes comparativos entre estancias", included: true },
    { label: "Reproducción", included: true },
    { label: "Asignación de tareas", included: true },
    { label: "Finanzas: ventas y compras", included: true },
    { label: "Soporte dedicado", included: true },
  ] },
];

const currentPlanName = "Esencial";

const usage = [
  { label: "Animales", current: 38, max: 50 },
  { label: "Usuarios", current: 1, max: 1 },
  { label: "Corrales", current: 4, max: 5 },
];

export default function SubscriptionPage() {
  const { user } = useAuth();
  const [period, setPeriod] = useState<BillingPeriod>("month");

  if (user?.role !== "OWNER") return <div className="mx-auto max-w-3xl p-6 md:p-8"><h1 className="text-2xl font-semibold">Suscripción</h1><p className="mt-2 text-sm text-muted-foreground">Esta vista está disponible para administración.</p></div>;

  return <div className="mx-auto max-w-7xl space-y-7 p-6 md:p-8">
    <header><p className="text-sm font-medium text-primary">Cuenta de la granja</p><h1 className="mt-1 text-3xl font-semibold">Suscripción</h1><p className="mt-2 text-sm text-muted-foreground">Consulta tu plan y las opciones disponibles.</p></header>
    <section className="grid gap-5 lg:grid-cols-[1fr_1.35fr]">
      <div className="flex flex-col justify-between gap-6 rounded-lg border bg-card p-6"><div><div className="flex items-center gap-3"><div className="rounded-md bg-primary/10 p-2 text-primary"><CreditCard className="h-5 w-5" /></div><div><p className="text-sm text-muted-foreground">Plan actual</p><h2 className="text-xl font-semibold">{currentPlanName}</h2></div></div><p className="mt-5 text-sm text-muted-foreground">Tu granja está usando el plan gratuito.</p></div><div className="grid grid-cols-2 gap-3"><Usage icon={Warehouse} label="Animales" value={`${usage[0].current} de ${usage[0].max}`} /><Usage icon={Users} label="Usuarios" value={`${usage[1].current} de ${usage[1].max}`} /></div><div className="flex items-center gap-2 border-t pt-4 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4" />Sin datos de facturación configurados</div></div>
      <div className="rounded-lg border bg-card p-6"><div className="flex items-center gap-3"><CircleHelp className="h-5 w-5 text-primary" /><div><h2 className="font-semibold">Uso del plan</h2><p className="text-sm text-muted-foreground">Límites y detalles de tu suscripción</p></div></div><div className="mt-6 space-y-5">{usage.map((item) => <div key={item.label}><div className="mb-2 flex justify-between text-sm"><span>{item.label}</span><span className="text-muted-foreground">{item.current} / {item.max}</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (item.current / item.max) * 100)}%` }} /></div></div>)}</div></div>
    </section>
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><h2 className="font-semibold">Planes disponibles</h2><p className="mt-1 text-sm text-muted-foreground">Compara opciones para las necesidades de tu granja.</p></div><PeriodToggle period={period} onChange={setPeriod} /></div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">{plans.map((plan) => <PlanCard key={plan.name} plan={plan} period={period} isCurrent={plan.name === currentPlanName} />)}</div>
    </section>
    <p className="text-xs text-muted-foreground">Precios en dólares estadounidenses. El pago de suscripciones aún no está habilitado.</p>
  </div>;
}

function PeriodToggle({ period, onChange }: { period: BillingPeriod; onChange: (period: BillingPeriod) => void }) {
  const options: { value: BillingPeriod; label: string }[] = [{ value: "month", label: "Mensual" }, { value: "year", label: "Anual" }];
  return <div className="inline-flex items-center gap-1 self-start rounded-md border bg-muted/50 p-1">{options.map((option) => <button key={option.value} type="button" onClick={() => onChange(option.value)} className={`h-8 rounded-sm px-3 text-sm font-medium transition-colors ${period === option.value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>{option.label}{option.value === "year" && <span className="ml-2 rounded-sm bg-primary/10 px-1.5 py-0.5 text-xs text-primary">2 meses gratis</span>}</button>)}</div>;
}

function PlanCard({ plan, period, isCurrent }: { plan: Plan; period: BillingPeriod; isCurrent: boolean }) {
  const isFree = plan.monthPrice === 0;
  const price = period === "month" ? plan.monthPrice : plan.yearPrice;
  const periodLabel = isFree ? "para siempre" : period === "month" ? "por mes" : "por año";

  return <article className={`flex flex-col rounded-lg border bg-card p-5 ${isCurrent ? "border-primary/50" : ""}`}>
    <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{plan.name}</h3>{isCurrent && <span className="rounded-sm bg-primary/10 px-2 py-1 text-xs text-primary">Plan actual</span>}</div>
    <p className="mt-3 min-h-10 text-sm text-muted-foreground">{plan.summary}</p>
    <p className="mt-5 text-3xl font-semibold">${price}<span className="ml-1 text-sm font-normal text-muted-foreground">{periodLabel}</span></p>
    <p className="mt-1 h-4 text-xs text-muted-foreground">{!isFree && period === "year" ? `Equivale a $${(plan.yearPrice / 12).toFixed(2)} por mes` : ""}</p>
    <ul className="my-5 flex-1 space-y-3 border-t pt-5">{plan.features.map((feature) => <li key={feature.label} className={`flex items-start gap-2 text-sm ${feature.included ? "" : "text-muted-foreground"}`}>{feature.included ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> : <X className="mt-0.5 h-4 w-4 shrink-0" />}{feature.label}</li>)}</ul>
    <button type="button" disabled className={`h-10 rounded-md px-4 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60 ${isCurrent ? "border" : "bg-primary text-primary-foreground"}`}>{isCurrent ? "Plan actual" : "Próximamente"}</button>
  </article>;
}

function Usage({ icon: Icon, label, value }: { icon: typeof Warehouse; label: string; value: string }) {
  return <div className="rounded-md bg-muted/50 p-3"><Icon className="mb-2 h-4 w-4 text-primary" /><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-sm font-medium">{value}</p></div>;
}
