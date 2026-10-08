"use client";

import { Award, CalendarCheck, CircleCheck, Flag, Footprints, Medal, Sparkles, Trophy } from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";

const achievements = [
  { title: "Primeros pasos", description: "Registra tus primeros 10 animales", progress: 10, goal: 10, icon: Footprints, complete: true },
  { title: "Rodeo en crecimiento", description: "Alcanza 100 animales registrados", progress: 82, goal: 100, icon: BeefIcon, complete: false },
  { title: "Al día con la salud", description: "Completa 20 registros sanitarios", progress: 14, goal: 20, icon: CircleCheck, complete: false },
  { title: "Constancia en el campo", description: "Registra actividad durante 7 días", progress: 4, goal: 7, icon: CalendarCheck, complete: false },
  { title: "Organización ejemplar", description: "Completa 50 actividades", progress: 31, goal: 50, icon: Flag, complete: false },
  { title: "Meta reproductiva", description: "Registra 25 eventos reproductivos", progress: 8, goal: 25, icon: Sparkles, complete: false },
];

function BeefIcon(props: React.ComponentProps<typeof Trophy>) {
  return <Trophy {...props} />;
}

export default function AchievementsPage() {
  const { user } = useAuth();
  const completed = achievements.filter((item) => item.complete).length;

  if (user?.role !== "OWNER") return <div className="mx-auto max-w-3xl p-6 md:p-8"><h1 className="text-2xl font-semibold">Logros</h1><p className="mt-2 text-sm text-muted-foreground">Esta vista está disponible para administración.</p></div>;

  return <div className="mx-auto max-w-6xl space-y-7 p-6 md:p-8">
    <header><p className="text-sm font-medium text-primary">Progreso de la granja</p><h1 className="mt-1 text-3xl font-semibold">Logros</h1><p className="mt-2 text-sm text-muted-foreground">Un vistazo a las metas alcanzadas y las que siguen en camino.</p></header>
    <section className="grid gap-5 md:grid-cols-[1.1fr_2fr]">
      <div className="flex min-h-52 flex-col justify-between rounded-lg border bg-card p-6"><div className="flex items-start justify-between"><div><p className="text-sm text-muted-foreground">Logros completados</p><p className="mt-2 text-4xl font-semibold">{completed}<span className="text-xl text-muted-foreground"> / {achievements.length}</span></p></div><div className="rounded-md bg-primary/10 p-3 text-primary"><Trophy className="h-6 w-6" /></div></div><div><div className="mb-2 flex justify-between text-xs text-muted-foreground"><span>Progreso general</span><span>{Math.round((completed / achievements.length) * 100)}%</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(completed / achievements.length) * 100}%` }} /></div></div></div>
      <div className="flex min-h-52 flex-col justify-between rounded-lg border bg-card p-6"><div className="flex items-start justify-between"><div><p className="text-sm text-muted-foreground">Próximo objetivo</p><h2 className="mt-2 text-xl font-semibold">Rodeo en crecimiento</h2><p className="mt-1 text-sm text-muted-foreground">Alcanza 100 animales registrados</p></div><Award className="h-7 w-7 text-primary" /></div><div><div className="mb-2 flex justify-between text-sm"><span>82 de 100 animales</span><span className="text-muted-foreground">82%</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: "82%" }} /></div></div></div>
    </section>
    <section className="space-y-3"><div className="flex items-center justify-between"><h2 className="font-semibold">Todas las metas</h2><span className="text-sm text-muted-foreground">{achievements.length} logros</span></div><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{achievements.map((item) => { const Icon = item.icon; const percent = Math.min(100, Math.round((item.progress / item.goal) * 100)); return <article key={item.title} className="flex min-h-48 flex-col justify-between rounded-lg border bg-card p-5"><div className="flex gap-3"><div className={`rounded-md p-2 ${item.complete ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}><Icon className="h-5 w-5" /></div><div><div className="flex flex-wrap items-center gap-2"><h3 className="font-medium">{item.title}</h3>{item.complete && <span className="rounded-sm bg-primary/10 px-2 py-0.5 text-xs text-primary">Completado</span>}</div><p className="mt-1 text-sm text-muted-foreground">{item.description}</p></div></div><div><div className="mb-2 flex justify-between text-xs text-muted-foreground"><span>{item.progress} de {item.goal}</span><span>{percent}%</span></div><div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} /></div></div></article>; })}</div></section>
    <p className="flex items-center gap-2 text-xs text-muted-foreground"><Medal className="h-4 w-4" />Los objetivos y avances mostrados son ilustrativos.</p>
  </div>;
}
