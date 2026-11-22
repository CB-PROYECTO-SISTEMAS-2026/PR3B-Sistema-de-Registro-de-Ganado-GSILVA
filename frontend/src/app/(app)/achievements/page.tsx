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
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:space-y-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-4">
        <div className="min-w-0">
          <p className="text-xs text-primary sm:text-sm">
            <T text="Progreso de la granja" />
          </p>
          <h1 className="text-lg font-semibold tracking-tight sm:text-xl md:text-2xl">
            <T text="Logros" />
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:mt-2 sm:text-sm">
            <T text="Metas predefinidas calculadas con los registros de tu granja." />
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="h-8 w-full text-xs sm:text-sm md:w-auto"
          disabled={loading}
          onClick={() => setRefresh((value) => value + 1)}
        >
          <T text="Actualizar progreso" />
        </Button>
      </header>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive sm:p-4"
        >
          {translate(error)}
        </p>
      )}
      {loading && (
        <p
          role="status"
          className="py-10 text-center text-sm text-muted-foreground sm:py-12"
        >
          <T text="Calculando tu progreso..." />
        </p>
      )}
      {!loading && !error && data && (
        <>
          <section className="grid grid-cols-1 gap-3 sm:gap-5 md:grid-cols-2">
            <article className="rounded-lg border bg-card p-3 sm:p-6">
              <Trophy className="mb-3 h-5 w-5 text-primary sm:mb-4 sm:h-7 sm:w-7" />
              <p className="text-xs text-muted-foreground sm:text-sm">
                <T text="Logros completados" />
              </p>
              <p className="mt-1 text-3xl font-semibold sm:mt-2 sm:text-4xl">
                {data.completed}{" "}
                <span className="text-lg text-muted-foreground sm:text-xl">
                  / {data.total}
                </span>
              </p>
              <p className="mt-2 text-xs text-muted-foreground sm:mt-3 sm:text-sm">
                {data.total
                  ? Math.round((data.completed / data.total) * 100)
                  : 0}
                <T text="% de las metas alcanzadas" />
              </p>
            </article>
            <article className="rounded-lg border bg-card p-3 sm:p-6">
              <Award className="mb-3 h-5 w-5 text-primary sm:mb-4 sm:h-7 sm:w-7" />
              <p className="text-xs text-muted-foreground sm:text-sm">
                <T text="Próximo objetivo" />
              </p>
              <h2 className="mt-1 break-words text-base font-semibold sm:mt-2 sm:text-xl">
                {translate(next?.title ?? "¡Todas las metas completadas!")}
              </h2>
              <p className="mt-2 text-xs text-muted-foreground sm:text-sm">
                {translate(
                  next?.description ??
                    "Continúa manteniendo actualizados los registros de tu granja.",
                )}
              </p>
              {next && <Progress item={next} />}
            </article>
          </section>
          <section className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.achievements.map((item) => (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-lg border bg-card p-3 sm:p-5"
              >
                <div>
                  <div className="mb-2 flex items-start gap-2 sm:mb-3">
                    {item.complete ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary sm:h-5 sm:w-5" />
                    ) : (
                      <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground sm:h-5 sm:w-5" />
                    )}
                    <h2 className="min-w-0 break-words text-sm font-semibold sm:text-base">
                      <T text={item.title} />
                    </h2>
                  </div>
                  <p className="text-xs text-muted-foreground sm:text-sm">
                    <T text={item.description} />
                  </p>
                  {item.complete && (
                    <p className="mt-2 text-[11px] font-semibold text-primary sm:text-xs">
                      <T text="Completado" />
                    </p>
                  )}
                </div>
                <Progress item={item} />
              </article>
            ))}
          </section>
          <p className="text-[11px] text-muted-foreground sm:text-xs">
            <T text="Actualizado:" />{" "}
            {new Date(data.calculatedAt).toLocaleString(locale, {
              timeZone: "America/La_Paz",
            })}
          </p>
          <p className="rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground sm:p-4 sm:text-sm">
            {translate(data.note)}
          </p>
        </>
      )}
    </div>
  );
}
function Progress({ item }: { item: Achievement }) {
  const translate = useT();
  return (
    <div className="mt-4 sm:mt-5">
      <div className="mb-2 flex justify-between gap-2 text-[11px] text-muted-foreground sm:text-xs">
        <span>
          {item.progress} / {item.goal}
        </span>
        <span>{item.percent}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={translate(item.title)}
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
