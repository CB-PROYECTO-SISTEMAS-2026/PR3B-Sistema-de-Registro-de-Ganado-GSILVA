"use client";
import { useLocale } from "next-intl";
import { T, useT } from "@/i18n/LanguageProvider";

import { useEffect, useState, type FormEvent } from "react";
import {
  BarChart3,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { activityToday } from "@/features/activities/dates";
import { ApiError } from "@/lib/api/client";
import { StaffReportsWorkspace } from "@/features/reports/components/StaffReportsWorkspace";
import { PartnerDocuments } from "@/features/workspace/PartnerWorkspace";
import {
  getAnalytics,
  exportAnalytics,
  reportTypes,
  type AnalyticsReport,
  type ReportQuery,
  type ReportType,
} from "@/features/reports/analytics-api";

const DETAIL_PAGE_SIZE = 10;

function initialPeriod(): ReportQuery {
  const today = activityToday();
  const start = new Date(`${today}T12:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 89);
  return {
    type: "reproduction",
    from: start.toISOString().slice(0, 10),
    to: today,
  };
}

function formatCell(
  value: string | number | null | undefined,
  locale: string,
  translate: (value: string) => string,
) {
  if (value === null || value === undefined) {
    return (
      <span className="text-muted-foreground">
        <T text="Sin datos" />
      </span>
    );
  }
  if (typeof value === "number") {
    return value.toLocaleString(locale);
  }
  return translate(String(value));
}

export default function ReportsPage() {
  const { user } = useAuth();
  return ["OWNER", "PARTNER"].includes(user?.role ?? "") ? (
    <AdminReports />
  ) : (
    <StaffReportsWorkspace />
  );
}

function AdminReports() {
  const locale = useLocale();
  const translate = useT();
  const { token, user } = useAuth();
  const [query, setQuery] = useState<ReportQuery>(initialPeriod);
  const [from, setFrom] = useState(query.from);
  const [to, setTo] = useState(query.to);
  const [report, setReport] = useState<AnalyticsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [chartStyle, setChartStyle] = useState<"bar" | "line" | "donut">("bar");
  const [selectedDetail, setSelectedDetail] = useState<{
    columns: AnalyticsReport["columns"];
    row: AnalyticsReport["rows"][number];
  } | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const result = await getAnalytics(token!, query);
        if (!cancelled) {
          setReport(result);
          setPage(1);
        }
      } catch (err) {
        if (!cancelled) {
          setReport(null);
          setError(
            err instanceof ApiError
              ? err.message
              : "No se pudo generar el reporte.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [token, query]);

  function apply(event: FormEvent) {
    event.preventDefault();
    if (!from || !to || from > to || to > activityToday()) {
      setError("Revisa las fechas del período.");
      return;
    }
    setQuery({ ...query, from, to });
  }

  async function download() {
    if (!token || !report) return;
    setExporting(true);
    setError("");
    try {
      await exportAnalytics(token, {
        type: report.type,
        from: report.from,
        to: report.to,
      });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo exportar el reporte.",
      );
    } finally {
      setExporting(false);
    }
  }

  const max = Math.max(1, ...(report?.series.map((item) => item.value) ?? []));
  const pageCount = Math.max(
    1,
    Math.ceil((report?.rows.length ?? 0) / DETAIL_PAGE_SIZE),
  );
  const pageRows =
    report?.rows.slice(
      (page - 1) * DETAIL_PAGE_SIZE,
      page * DETAIL_PAGE_SIZE,
    ) ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:space-y-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-primary sm:text-sm">
            <T text="Análisis de tu granja" />
          </p>
          <h1 className="text-lg font-semibold tracking-tight sm:text-xl md:text-2xl">
            <T text="Reportes y análisis" />
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:mt-2 sm:text-sm">
            <T text="Indicadores calculados con tus registros, dentro del período seleccionado." />
          </p>
        </div>
        <Button
          size="sm"
          className="h-10 w-full sm:h-9 sm:w-auto"
          disabled={!report || loading || exporting}
          onClick={() => void download()}
        >
          {exporting ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Download className="size-4" />
          )}
          {exporting
            ? translate("Exportando...")
            : translate("Exportar Excel")}
        </Button>
      </header>

      <div
        className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible"
        aria-label={translate("Tipo de reporte")}
        role="tablist"
      >
        {Object.entries(reportTypes).map(([type, label]) => {
          const active = query.type === type;
          return (
            <button
              key={type}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setQuery({ ...query, type: type as ReportType })}
              className={`shrink-0 rounded-full border px-3 py-2 text-xs font-medium transition-colors sm:px-3.5 sm:text-sm ${
                active
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {translate(label)}
            </button>
          );
        })}
      </div>

      <form
        onSubmit={apply}
        className="rounded-2xl border bg-card p-3 shadow-sm sm:p-4"
      >
        <div className="mb-3 flex items-center gap-2 text-sm font-medium">
          <CalendarRange className="size-4 text-primary" />
          <T text="Período" />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="min-w-0 text-xs font-medium text-muted-foreground sm:text-sm">
            <T text="Desde" />
            <input
              required
              type="date"
              min="1900-01-01"
              max={to || activityToday()}
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              className="mt-1.5 block h-11 w-full min-w-0 appearance-none rounded-xl border bg-background px-3 text-sm text-foreground"
            />
          </label>
          <label className="min-w-0 text-xs font-medium text-muted-foreground sm:text-sm">
            <T text="Hasta" />
            <input
              required
              type="date"
              min={from || "1900-01-01"}
              max={activityToday()}
              value={to}
              onChange={(event) => setTo(event.target.value)}
              className="mt-1.5 block h-11 w-full min-w-0 appearance-none rounded-xl border bg-background px-3 text-sm text-foreground"
            />
          </label>
          <Button
            className="h-11 w-full rounded-xl sm:w-auto"
            type="submit"
            disabled={loading}
          >
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <T text="Generando..." />
              </>
            ) : (
              <T text="Generar reporte" />
            )}
          </Button>
        </div>
      </form>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {translate(error)}
        </p>
      )}

      {loading && (
        <div
          role="status"
          className="flex flex-col items-center justify-center gap-3 rounded-2xl border bg-card py-16"
        >
          <Loader2 className="size-6 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">
            <T text="Consultando los registros de la granja..." />
          </p>
        </div>
      )}

      {!loading && report && (
        <>
          <div className="flex flex-col gap-1 rounded-2xl border bg-card p-3 sm:flex-row sm:items-end sm:justify-between sm:p-4">
            <div className="min-w-0">
              <h2 className="break-words text-base font-semibold sm:text-xl">
                {translate(report.title)}
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                {report.from} <T text="al" /> {report.to}
                <span className="mx-1.5 text-border">·</span>
                <T text="Generado" />{" "}
                {new Date(report.generatedAt).toLocaleString(locale, {
                  timeZone: "America/La_Paz",
                })}
              </p>
            </div>
          </div>

          <section className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
            {report.metrics.map((metric) => (
              <article
                key={`${metric.label}-${metric.unit ?? ""}`}
                className="rounded-2xl border bg-card p-3 shadow-sm sm:p-4"
              >
                <p className="line-clamp-2 text-[11px] font-medium text-muted-foreground sm:text-xs">
                  {translate(metric.label)}
                </p>
                <p className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">
                  {metric.value.toLocaleString(locale, {
                    maximumFractionDigits: 2,
                  })}
                  {metric.unit ? (
                    <span className="ml-1 text-xs font-medium text-muted-foreground sm:text-sm">
                      {translate(metric.unit)}
                    </span>
                  ) : null}
                </p>
              </article>
            ))}
          </section>

          {report.notes.length > 0 && (
            <section className="space-y-2 rounded-2xl border border-dashed bg-muted/20 p-3 sm:p-4">
              <h3 className="text-xs font-semibold sm:text-sm">
                <T text="Alcance de este reporte" />
              </h3>
              {report.notes.map((note) => (
                <p
                  key={translate(note)}
                  className="text-xs leading-relaxed text-muted-foreground sm:text-sm"
                >
                  {translate(note)}
                </p>
              ))}
            </section>
          )}

          {report.series.length > 0 &&
            report.series.some((item) => item.value > 0) && (
              <section className="rounded-2xl border bg-card p-3 shadow-sm sm:p-5">
                <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold sm:text-base">
                  <BarChart3 className="size-4 shrink-0 text-primary" />
                  {report.type === "evolution"
                    ? translate("Peso promedio por mes (kg)")
                    : report.type === "ranking"
                      ? translate("Diez mayores pesos (kg)")
                      : report.type === "weighting"
                        ? translate("Peso promedio mensual (kg)")
                        : translate("Resumen de registros")}
                </h3>
                <div
                  className="mb-4 flex flex-wrap gap-2"
                  aria-label={translate("Tipo de gráfica")}
                >
                  {(
                    [
                      ["bar", "Barras"],
                      ["line", "Línea"],
                      ["donut", "Dona"],
                    ] as const
                  ).map(([style, label]) => (
                    <Button
                      key={style}
                      type="button"
                      size="sm"
                      variant={chartStyle === style ? "default" : "outline"}
                      aria-pressed={chartStyle === style}
                      onClick={() => setChartStyle(style)}
                    >
                      <T text={label} />
                    </Button>
                  ))}
                </div>
                {chartStyle === "line" && report.series.length > 1 ? (
                  <div className="overflow-x-auto">
                    <svg
                      role="img"
                      aria-label={translate("Gráfica de línea del reporte")}
                      viewBox="0 0 720 240"
                      className="h-56 min-w-[560px] w-full"
                    >
                      <line
                        x1="36"
                        y1="210"
                        x2="700"
                        y2="210"
                        stroke="currentColor"
                        className="text-border"
                      />
                      <polyline
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        className="text-primary"
                        points={report.series
                          .map(
                            (item, index) =>
                              `${44 + (index * 640) / Math.max(1, report.series.length - 1)},${204 - (item.value / max) * 180}`,
                          )
                          .join(" ")}
                      />
                      {report.series.map((item, index) => {
                        const x =
                          44 +
                          (index * 640) / Math.max(1, report.series.length - 1);
                        const y = 204 - (item.value / max) * 180;
                        return (
                          <g key={`${item.label}-${index}`}>
                            <circle
                              cx={x}
                              cy={y}
                              r="4"
                              fill="currentColor"
                              className="text-primary"
                            />
                            <text
                              x={x}
                              y="230"
                              textAnchor="middle"
                              fontSize="10"
                              fill="currentColor"
                            >
                              {item.label.slice(0, 12)}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                ) : chartStyle === "donut" ? (
                  <div className="flex flex-col items-center gap-5 py-3 sm:flex-row sm:justify-center">
                    <div
                      role="img"
                      aria-label={translate("Gráfica de dona del reporte")}
                      className="size-44 shrink-0 rounded-full"
                      style={{
                        background: `conic-gradient(${report.series
                          .map((item, index) => {
                            const total = report.series.reduce(
                              (sum, entry) => sum + entry.value,
                              0,
                            );
                            const start =
                              (report.series
                                .slice(0, index)
                                .reduce((sum, entry) => sum + entry.value, 0) /
                                total) *
                              100;
                            const end =
                              start + (item.value / total) * 100;
                            return `var(--chart-${(index % 5) + 1}) ${start}% ${end}%`;
                          })
                          .join(", ")})`,
                      }}
                    />
                    <div className="max-h-56 space-y-2 overflow-y-auto">
                      {report.series.map((item, index) => (
                        <div
                          key={`${item.label}-${index}`}
                          className="flex items-center gap-2 text-sm"
                        >
                          <span
                            className="size-3 rounded-sm"
                            style={{
                              backgroundColor: `var(--chart-${(index % 5) + 1})`,
                            }}
                          />
                          <span>{translate(item.label)}</span>
                          <strong className="ml-auto pl-4 tabular-nums">
                            {item.value.toLocaleString(locale)}
                          </strong>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
                    {report.series.map((item, index) => (
                      <div
                        key={`${item.label}-${index}`}
                        className="space-y-1.5"
                      >
                        <div className="flex items-baseline justify-between gap-3 text-xs sm:text-sm">
                          <span className="min-w-0 break-words font-medium">
                            {translate(item.label)}
                          </span>
                          <span className="shrink-0 tabular-nums text-muted-foreground">
                            {item.value.toLocaleString(locale)}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-muted sm:h-2.5">
                          <div
                            className="h-full rounded-full bg-primary transition-[width] duration-300"
                            style={{ width: `${(item.value / max) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

          <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <div className="flex items-center justify-between gap-2 border-b px-3 py-3 sm:px-4">
              <h3 className="text-sm font-semibold sm:text-base">
                <T text="Detalle" />
                <span className="ml-1.5 font-normal text-muted-foreground">
                  · {report.rows.length} <T text="registros" />
                </span>
              </h3>
            </div>

            {report.rows.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground sm:p-12">
                <T text="No hay registros para este reporte en el período seleccionado." />
              </p>
            ) : (
              <>
                {/* Mobile: card list */}
                <div className="divide-y md:hidden">
                  {pageRows.map((row, index) => {
                    const primary = report.columns[0];
                    const secondary = report.columns.slice(1, 4);
                    return (
                      <article
                        key={(page - 1) * DETAIL_PAGE_SIZE + index}
                        className="space-y-2.5 p-3"
                      >
                        {primary && (
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[11px] text-muted-foreground">
                                {translate(primary.label)}
                              </p>
                              <p className="mt-0.5 break-words text-sm font-medium">
                                {formatCell(
                                  row[primary.key],
                                  locale,
                                  translate,
                                )}
                              </p>
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-8 shrink-0"
                              onClick={() =>
                                setSelectedDetail({
                                  columns: report.columns,
                                  row,
                                })
                              }
                            >
                              <T text="Ver" />
                            </Button>
                          </div>
                        )}
                        <dl className="grid grid-cols-2 gap-2">
                          {secondary.map((column) => (
                            <div key={column.key} className="min-w-0">
                              <dt className="text-[11px] text-muted-foreground">
                                {translate(column.label)}
                              </dt>
                              <dd className="mt-0.5 break-words text-xs">
                                {formatCell(
                                  row[column.key],
                                  locale,
                                  translate,
                                )}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </article>
                    );
                  })}
                </div>

                {/* Desktop: table */}
                <div className="hidden max-w-full overflow-x-auto overscroll-x-contain md:block">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-muted/40">
                      <tr>
                        <th
                          scope="col"
                          className="sticky left-0 z-10 min-w-28 bg-muted/40 px-3 py-3"
                        >
                          <span className="sr-only">
                            <T text="Ver detalle" />
                          </span>
                        </th>
                        {report.columns.map((column) => (
                          <th
                            key={column.key}
                            scope="col"
                            className="whitespace-nowrap px-3 py-3 text-xs font-medium sm:px-4 sm:text-sm"
                          >
                            {translate(column.label)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.map((row, index) => (
                        <tr
                          key={(page - 1) * DETAIL_PAGE_SIZE + index}
                          className="border-t"
                        >
                          <td className="sticky left-0 z-10 bg-card px-3 py-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setSelectedDetail({
                                  columns: report.columns,
                                  row,
                                })
                              }
                            >
                              <T text="Ver detalle" />
                            </Button>
                          </td>
                          {report.columns.map((column) => (
                            <td
                              key={column.key}
                              className="break-words px-4 py-3 [overflow-wrap:anywhere]"
                            >
                              {formatCell(
                                row[column.key],
                                locale,
                                translate,
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {report.rows.length > DETAIL_PAGE_SIZE && (
                  <div className="flex flex-col gap-3 border-t p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
                    <p className="text-center text-xs text-muted-foreground sm:text-left sm:text-sm">
                      <T text="Mostrando" />{" "}
                      {(page - 1) * DETAIL_PAGE_SIZE + 1}
                      {"–"}
                      {Math.min(page * DETAIL_PAGE_SIZE, report.rows.length)}{" "}
                      <T text="de" /> {report.rows.length}
                    </p>
                    <div className="grid grid-cols-3 items-center gap-2 sm:flex">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-9"
                        disabled={page <= 1}
                        onClick={() => setPage(page - 1)}
                      >
                        <ChevronLeft className="size-4" />
                        <span className="hidden sm:inline">
                          <T text="Anterior" />
                        </span>
                      </Button>
                      <span className="text-center text-xs font-medium sm:min-w-20 sm:text-sm">
                        {page} / {pageCount}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-9 justify-self-end"
                        disabled={page >= pageCount}
                        onClick={() => setPage(page + 1)}
                      >
                        <span className="hidden sm:inline">
                          <T text="Siguiente" />
                        </span>
                        <ChevronRight className="size-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          <Dialog
            open={selectedDetail !== null}
            onOpenChange={(open) => {
              if (!open) setSelectedDetail(null);
            }}
          >
            <DialogPopup className="flex max-h-[calc(100dvh-2rem)] w-[calc(100%-1.5rem)] max-w-xl flex-col overflow-hidden p-0">
              <div className="shrink-0 border-b p-4 pr-12">
                <DialogTitle className="break-words">
                  <T text="Ver detalle" />
                </DialogTitle>
              </div>
              <dl className="min-h-0 flex-1 space-y-0 overflow-y-auto p-2 sm:p-3">
                {selectedDetail?.columns.map((column) => {
                  const value = selectedDetail.row[column.key];
                  return (
                    <div
                      key={column.key}
                      className="grid gap-1 rounded-xl px-3 py-3 odd:bg-muted/30 sm:grid-cols-[minmax(8rem,0.85fr)_minmax(0,1.15fr)] sm:gap-4"
                    >
                      <dt className="text-xs font-medium text-muted-foreground sm:text-sm">
                        {translate(column.label)}
                      </dt>
                      <dd className="min-w-0 break-words text-sm [overflow-wrap:anywhere]">
                        {formatCell(value, locale, translate)}
                      </dd>
                    </div>
                  );
                })}
              </dl>
              <div className="shrink-0 border-t p-3 sm:p-4">
                <Button
                  type="button"
                  className="h-11 w-full sm:h-9 sm:w-auto"
                  onClick={() => setSelectedDetail(null)}
                >
                  <T text="Cerrar" />
                </Button>
              </div>
            </DialogPopup>
          </Dialog>

          <p className="text-xs text-muted-foreground">
            <T text="La exportación incluye todos los registros del resultado, los indicadores y las notas de alcance." />
          </p>
        </>
      )}

      <details className="group overflow-hidden rounded-2xl border bg-card open:shadow-sm">
        <summary className="flex cursor-pointer list-none items-center gap-2 p-3 text-sm font-semibold marker:content-none sm:p-4 sm:text-base [&::-webkit-details-marker]:hidden">
          <FileText className="size-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1">
            <T text="Documentos de campo de la granja" />
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
        </summary>
        <div className="border-t">
          {user?.role === "PARTNER" ? (
            <PartnerDocuments />
          ) : (
            <StaffReportsWorkspace embedded />
          )}
        </div>
      </details>
    </div>
  );
}
