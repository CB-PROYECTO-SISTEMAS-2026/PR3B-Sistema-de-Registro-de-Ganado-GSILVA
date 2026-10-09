"use client";
import { useState } from "react";
import { Bot, Check, CircleHelp, CreditCard, Fence, Loader2, ShieldCheck, Users, Warehouse, X } from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useBilling } from "@/features/billing/hooks/useBilling";
import type { BillingSummary, Plan, PlanFeature, UsageItem } from "@/features/billing/types";

type PeriodView = "month" | "year";

const featureLabels: { feature: PlanFeature; label: string }[] = [
  { feature: "OFFLINE", label: "Modo offline" },
  { feature: "REPRODUCTION", label: "Reproducción" },
  { feature: "TASKS", label: "Asignación de tareas" },
  { feature: "FINANCE", label: "Finanzas: ventas y compras" },
];

const numberFormat = new Intl.NumberFormat("es-BO");

function formatLimit(limit: number | null) {
  return limit === null ? "Ilimitado" : numberFormat.format(limit);
}

function limitLabel(limit: number | null, singular: string, plural: string) {
  if (limit === null) return `${plural.charAt(0).toUpperCase()}${plural.slice(1)} ilimitados`;
  return limit === 1 ? `1 ${singular}` : `Hasta ${numberFormat.format(limit)} ${plural}`;
}

function planFeatures(plan: Plan) {
  return [
    { label: limitLabel(plan.maxAnimals, "animal", "animales"), included: true },
    { label: limitLabel(plan.maxUsers, "usuario", "usuarios"), included: true },
    { label: limitLabel(plan.maxCorrals, "corral", "corrales"), included: true },
    { label: `Asistente IA: ${numberFormat.format(plan.maxAiMessages)} mensajes/mes`, included: true },
    { label: "Registro de animales y actividades", included: true },
    ...featureLabels.map(({ feature, label }) => ({ label, included: plan.features.includes(feature) })),
  ];
}

export default function SubscriptionPage() {
  const { user } = useAuth();
  const { plans, summary, isLoading, error, refresh } = useBilling();
  const [period, setPeriod] = useState<PeriodView>("month");

  if (user?.role !== "OWNER") return <div className="mx-auto max-w-3xl p-6 md:p-8"><h1 className="text-2xl font-semibold">Suscripción</h1><p className="mt-2 text-sm text-muted-foreground">Esta vista está disponible para administración.</p></div>;

  return <div className="mx-auto max-w-7xl space-y-7 p-6 md:p-8">
    <header><p className="text-sm font-medium text-primary">Cuenta de la granja</p><h1 className="mt-1 text-3xl font-semibold">Suscripción</h1><p className="mt-2 text-sm text-muted-foreground">Consulta tu plan y las opciones disponibles.</p></header>
    {isLoading && !summary ? <div className="flex items-center gap-2 rounded-lg border bg-card p-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Cargando suscripción…</div>
      : error ? <div className="rounded-lg border border-destructive/40 bg-card p-6"><p className="text-sm text-destructive">{error}</p><button type="button" onClick={refresh} className="mt-3 h-9 rounded-md border px-3 text-sm font-medium">Reintentar</button></div>
      : summary && <>
        <CurrentPlan summary={summary} />
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><h2 className="font-semibold">Planes disponibles</h2><p className="mt-1 text-sm text-muted-foreground">Compara opciones para las necesidades de tu granja.</p></div><PeriodToggle period={period} onChange={setPeriod} /></div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">{plans.map((plan) => <PlanCard key={plan.id} plan={plan} period={period} isCurrent={plan.key === summary.plan.key} />)}</div>
        </section>
        <p className="text-xs text-muted-foreground">Precios en dólares estadounidenses. El pago de suscripciones aún no está habilitado.</p>
      </>}
  </div>;
}

function CurrentPlan({ summary }: { summary: BillingSummary }) {
  const { plan, subscription, usage } = summary;
  const periodText = subscription?.billingPeriod === "YEARLY" ? "anual" : "mensual";
  const description = plan.isFree || !subscription ? "Tu granja está usando el plan gratuito." : `Suscripción ${periodText}${subscription.endDate ? `, se renueva el ${new Date(subscription.endDate).toLocaleDateString("es-BO")}` : ""}.`;
  const usageRows: { label: string; icon: typeof Warehouse; item: UsageItem }[] = [
    { label: "Animales", icon: Warehouse, item: usage.animals },
    { label: "Usuarios", icon: Users, item: usage.users },
    { label: "Corrales", icon: Fence, item: usage.corrals },
    { label: "Mensajes IA este mes", icon: Bot, item: usage.aiMessages },
  ];

  return <section className="grid gap-5 lg:grid-cols-[1fr_1.35fr]">
    <div className="flex flex-col justify-between gap-6 rounded-lg border bg-card p-6"><div><div className="flex items-center gap-3"><div className="rounded-md bg-primary/10 p-2 text-primary"><CreditCard className="h-5 w-5" /></div><div><p className="text-sm text-muted-foreground">Plan actual</p><h2 className="text-xl font-semibold">{plan.name}</h2></div></div><p className="mt-5 text-sm text-muted-foreground">{description}</p></div><div className="grid grid-cols-2 gap-3"><Usage icon={Warehouse} label="Animales" value={`${numberFormat.format(usage.animals.used)} de ${formatLimit(usage.animals.limit)}`} /><Usage icon={Users} label="Usuarios" value={`${numberFormat.format(usage.users.used)} de ${formatLimit(usage.users.limit)}`} /></div><div className="flex items-center gap-2 border-t pt-4 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4" />{subscription ? "Facturación gestionada por Stripe" : "Sin datos de facturación configurados"}</div></div>
    <div className="rounded-lg border bg-card p-6"><div className="flex items-center gap-3"><CircleHelp className="h-5 w-5 text-primary" /><div><h2 className="font-semibold">Uso del plan</h2><p className="text-sm text-muted-foreground">Límites y detalles de tu suscripción</p></div></div><div className="mt-6 space-y-5">{usageRows.map(({ label, icon: Icon, item }) => {
      const percent = item.limit ? Math.min(100, (item.used / item.limit) * 100) : 0;
      const isFull = item.limit !== null && item.used >= item.limit;
      return <div key={label}><div className="mb-2 flex justify-between text-sm"><span className="flex items-center gap-2"><Icon className="h-4 w-4 text-muted-foreground" />{label}</span><span className={isFull ? "font-medium text-destructive" : "text-muted-foreground"}>{numberFormat.format(item.used)} / {formatLimit(item.limit)}</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full ${isFull ? "bg-destructive" : "bg-primary"}`} style={{ width: `${percent}%` }} /></div></div>;
    })}</div></div>
  </section>;
}

function PeriodToggle({ period, onChange }: { period: PeriodView; onChange: (period: PeriodView) => void }) {
  const options: { value: PeriodView; label: string }[] = [{ value: "month", label: "Mensual" }, { value: "year", label: "Anual" }];
  return <div className="inline-flex items-center gap-1 self-start rounded-md border bg-muted/50 p-1">{options.map((option) => <button key={option.value} type="button" onClick={() => onChange(option.value)} className={`h-8 rounded-sm px-3 text-sm font-medium transition-colors ${period === option.value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>{option.label}{option.value === "year" && <span className="ml-2 rounded-sm bg-primary/10 px-1.5 py-0.5 text-xs text-primary">2 meses gratis</span>}</button>)}</div>;
}

function PlanCard({ plan, period, isCurrent }: { plan: Plan; period: PeriodView; isCurrent: boolean }) {
  const price = period === "month" ? plan.monthPrice : plan.yearPrice;
  const periodLabel = plan.isFree ? "para siempre" : period === "month" ? "por mes" : "por año";

  return <article className={`flex flex-col rounded-lg border bg-card p-5 ${isCurrent ? "border-primary/50" : ""}`}>
    <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{plan.name}</h3>{isCurrent && <span className="rounded-sm bg-primary/10 px-2 py-1 text-xs text-primary">Plan actual</span>}</div>
    <p className="mt-3 min-h-10 text-sm text-muted-foreground">{plan.description}</p>
    <p className="mt-5 text-3xl font-semibold">${numberFormat.format(price)}<span className="ml-1 text-sm font-normal text-muted-foreground">{periodLabel}</span></p>
    <p className="mt-1 h-4 text-xs text-muted-foreground">{!plan.isFree && period === "year" ? `Equivale a $${(plan.yearPrice / 12).toFixed(2)} por mes` : ""}</p>
    <ul className="my-5 flex-1 space-y-3 border-t pt-5">{planFeatures(plan).map((feature) => <li key={feature.label} className={`flex items-start gap-2 text-sm ${feature.included ? "" : "text-muted-foreground"}`}>{feature.included ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> : <X className="mt-0.5 h-4 w-4 shrink-0" />}{feature.label}</li>)}</ul>
    <button type="button" disabled className={`h-10 rounded-md px-4 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60 ${isCurrent ? "border" : "bg-primary text-primary-foreground"}`}>{isCurrent ? "Plan actual" : "Próximamente"}</button>
  </article>;
}

function Usage({ icon: Icon, label, value }: { icon: typeof Warehouse; label: string; value: string }) {
  return <div className="rounded-md bg-muted/50 p-3"><Icon className="mb-2 h-4 w-4 text-primary" /><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-sm font-medium">{value}</p></div>;
}
