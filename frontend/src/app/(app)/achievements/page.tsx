"use client";
import { useLocale } from "next-intl";
import { T, useT } from "@/i18n/LanguageProvider";

import { useEffect, useState } from "react";
import { Award, CheckCircle2, Trophy } from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  getAchievements,
  type Achievement,
  type AchievementSummary,
} from "@/features/achievements/api";
import { ApiError } from "@/lib/api/client";
import { Button } from "@/components/ui/button";

export default function AchievementsPage() {
  const locale = useLocale();
  const translate = useT();
  const { user, token } = useAuth();
  const [data, setData] = useState<AchievementSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!token || !["OWNER", "PARTNER"].includes(user?.role ?? "")) return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const summary = await getAchievements(token!);
        if (!cancelled) setData(summary);
      } catch (err) {
        if (!cancelled)
          setError(
            err instanceof ApiError
              ? err.message
              : "No se pudo cargar el progreso.",
          );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [token, user?.role, refresh]);
  if (!["OWNER", "PARTNER"].includes(user?.role ?? "")) return null;
  const next = data?.achievements
    .filter((item) => !item.complete)
    .sort((a, b) => b.percent - a.percent)[0];
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6 md:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-primary">
            <T text="Progreso de la granja" />
          </p>
          <h1 className="text-3xl font-semibold">
            <T text="Logros" />
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            <T text="Metas predefinidas calculadas con los registros de tu granja." />
          </p>
        </div>
        <Button
          variant="outline"
          disabled={loading}
          onClick={() => setRefresh((value) => value + 1)}
        >
          <T text="Actualizar progreso" />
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
        <p role="status" className="py-12 text-center text-muted-foreground">
          <T text="Calculando tu progreso..." />
        </p>
      )}
      {!loading && !error && data && (
        <>
          <section className="grid gap-5 md:grid-cols-2">
            <article className="rounded-lg border bg-card p-6">
              <Trophy className="mb-4 h-7 w-7 text-primary" />
              <p className="text-sm text-muted-foreground">
                <T text="Logros completados" />
              </p>
              <p className="mt-2 text-4xl font-semibold">
                {data.completed}{" "}
                <span className="text-xl text-muted-foreground">
                  / {data.total}
                </span>
              </p>
              <p className="mt-3 text-sm text-muted-foreground">
                {data.total
                  ? Math.round((data.completed / data.total) * 100)
                  : 0}
                <T text="% de las metas alcanzadas" />
              </p>
            </article>
            <article className="rounded-lg border bg-card p-6">
              <Award className="mb-4 h-7 w-7 text-primary" />
              <p className="text-sm text-muted-foreground">
                <T text="Próximo objetivo" />
              </p>
              <h2 className="mt-2 text-xl font-semibold">
                {translate(next?.title ?? "¡Todas las metas completadas!")}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {translate(
                  next?.description ??
                    "Continúa manteniendo actualizados los registros de tu granja.",
                )}
              </p>
              {next && <Progress item={next} />}
            </article>
          </section>
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.achievements.map((item) => (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-lg border bg-card p-5"
              >
                <div>
                  <div className="mb-3 flex items-center gap-2">
                    {item.complete ? (
                      <CheckCircle2 className="h-5 w-5 text-primary" />
                    ) : (
                      <Trophy className="h-5 w-5 text-muted-foreground" />
                    )}
                    <h2 className="font-semibold">
                      <T text={item.title} />
                    </h2>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    <T text={item.description} />
                  </p>
                  {item.complete && (
                    <p className="mt-2 text-xs font-semibold text-primary">
                      <T text="Completado" />
                    </p>
                  )}
                </div>
                <Progress item={item} />
              </article>
            ))}
          </section>
          <p className="text-xs text-muted-foreground">
            <T text="Actualizado:" />{" "}
            {new Date(data.calculatedAt).toLocaleString(locale, {
              timeZone: "America/La_Paz",
            })}
          </p>
          <p className="rounded-lg border bg-muted/30 p-4 text-sm text-muted-foreground">
            {data.note}
          </p>
        </>
      )}
    </div>
  );
}
function Progress({ item }: { item: Achievement }) {
  return (
    <div className="mt-5">
      <div className="mb-2 flex justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {item.progress} / {item.goal}
        </span>
        <span>{item.percent}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={item.title}
        aria-valuemin={0}
        aria-valuemax={item.goal}
        aria-valuenow={Math.min(item.progress, item.goal)}
        className="h-2 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${item.percent}%` }}
        />
      </div>
    </div>
  );
}
