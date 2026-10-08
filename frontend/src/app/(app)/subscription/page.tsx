"use client";

import { Check, CircleHelp, CreditCard, ShieldCheck, Users, Warehouse } from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";

const plans = [
  { name: "Esencial", price: "$0", period: "para siempre", summary: "Para comenzar a organizar tu operación.", features: ["Hasta 50 animales", "1 usuario", "Registro de actividades", "Resumen básico"] },
  { name: "Campo", price: "$19", period: "por mes", summary: "Más herramientas para una operación en expansión.", features: ["Hasta 500 animales", "Hasta 10 usuarios", "Reportes y análisis", "Gestión sanitaria"] },
  { name: "Estancia", price: "$49", period: "por mes", summary: "Control completo para equipos y rodeos grandes.", features: ["Animales ilimitados", "Usuarios ilimitados", "Reportes avanzados", "Soporte prioritario"] },
];

export default function SubscriptionPage() {
  const { user } = useAuth();

  if (user?.role !== "OWNER") return <div className="mx-auto max-w-3xl p-6 md:p-8"><h1 className="text-2xl font-semibold">Suscripción</h1><p className="mt-2 text-sm text-muted-foreground">Esta vista está disponible para administración.</p></div>;

  return <div className="mx-auto max-w-6xl space-y-7 p-6 md:p-8">
    <header><p className="text-sm font-medium text-primary">Cuenta de la granja</p><h1 className="mt-1 text-3xl font-semibold">Suscripción</h1><p className="mt-2 text-sm text-muted-foreground">Consulta tu plan y las opciones disponibles.</p></header>
    <section className="grid gap-5 lg:grid-cols-[1fr_1.35fr]">
      <div className="flex flex-col justify-between gap-6 rounded-lg border bg-card p-6"><div><div className="flex items-center gap-3"><div className="rounded-md bg-primary/10 p-2 text-primary"><CreditCard className="h-5 w-5" /></div><div><p className="text-sm text-muted-foreground">Plan actual</p><h2 className="text-xl font-semibold">Esencial</h2></div></div><p className="mt-5 text-sm text-muted-foreground">Tu granja está usando el plan gratuito.</p></div><div className="grid grid-cols-2 gap-3"><Usage icon={Warehouse} label="Animales" value="38 de 50" /><Usage icon={Users} label="Usuarios" value="3 de 1" /></div><div className="flex items-center gap-2 border-t pt-4 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4" />Sin datos de facturación configurados</div></div>
      <div className="rounded-lg border bg-card p-6"><div className="flex items-center gap-3"><CircleHelp className="h-5 w-5 text-primary" /><div><h2 className="font-semibold">Uso del plan</h2><p className="text-sm text-muted-foreground">Límites y detalles de tu suscripción</p></div></div><div className="mt-6 space-y-5">{[{ label: "Animales", current: 38, max: 50, display: "38 / 50" }, { label: "Usuarios", current: 3, max: 10, display: "3 / 10 activos" }, { label: "Corrales", current: 6, max: 10, display: "6 / 10" }].map((item) => <div key={item.label}><div className="mb-2 flex justify-between text-sm"><span>{item.label}</span><span className="text-muted-foreground">{item.display}</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (item.current / item.max) * 100)}%` }} /></div></div>)}</div></div>
    </section>
    <section className="space-y-3"><div><h2 className="font-semibold">Planes disponibles</h2><p className="mt-1 text-sm text-muted-foreground">Compara opciones para las necesidades de tu granja.</p></div><div className="grid gap-4 lg:grid-cols-3">{plans.map((plan, index) => <article key={plan.name} className={`flex flex-col rounded-lg border bg-card p-5 ${index === 0 ? "border-primary/50" : ""}`}><div className="flex items-center justify-between"><h3 className="font-semibold">{plan.name}</h3>{index === 0 && <span className="rounded-sm bg-primary/10 px-2 py-1 text-xs text-primary">Plan actual</span>}</div><p className="mt-3 text-sm text-muted-foreground">{plan.summary}</p><p className="mt-5 text-3xl font-semibold">{plan.price}<span className="ml-1 text-sm font-normal text-muted-foreground">{plan.period}</span></p><ul className="my-5 flex-1 space-y-3 border-t pt-5">{plan.features.map((feature) => <li key={feature} className="flex items-start gap-2 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{feature}</li>)}</ul><button type="button" disabled className={`h-10 rounded-md px-4 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60 ${index === 0 ? "border" : "bg-primary text-primary-foreground"}`}>{index === 0 ? "Plan actual" : "Próximamente"}</button></article>)}</div></section>
    <p className="text-xs text-muted-foreground">Planes, precios y límites presentados como ejemplo. La administración de suscripciones aún no está habilitada.</p>
  </div>;
}

function Usage({ icon: Icon, label, value }: { icon: typeof Warehouse; label: string; value: string }) {
  return <div className="rounded-md bg-muted/50 p-3"><Icon className="mb-2 h-4 w-4 text-primary" /><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-sm font-medium">{value}</p></div>;
}
