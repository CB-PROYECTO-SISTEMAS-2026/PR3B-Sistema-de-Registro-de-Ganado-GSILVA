"use client";
import { useLocale } from "next-intl";
import { T, useT } from "@/i18n/LanguageProvider";

import { useEffect, useState, type FormEvent } from "react";
import { BarChart3, Download, FileText } from "lucide-react";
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
import {
  getAnalytics,
  exportAnalytics,
  reportTypes,
  type AnalyticsReport,
  type ReportQuery,
  type ReportType,
} from "@/features/reports/analytics-api";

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

export default function ReportsPage() {
  const { user } = useAuth();
  return user?.role === "OWNER" ? <AdminReports /> : <StaffReportsWorkspace />;
}

function AdminReports() {
  const locale = useLocale();
  const translate = useT();
  const { token } = useAuth();
  const [query, setQuery] = useState<ReportQuery>(initialPeriod);
  const [from, setFrom] = useState(query.from);
  const [to, setTo] = useState(query.to);
  const [report, setReport] = useState<AnalyticsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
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
  const pageCount = Math.max(1, Math.ceil((report?.rows.length ?? 0) / 20));

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 md:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-primary">
            <T text="Análisis de tu granja" />
          </p>
          <h1 className="text-2xl font-semibold sm:text-3xl">
            <T text="Reportes y análisis" />
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            <T text="Indicadores calculados con tus registros, dentro del período seleccionado." />
          </p>
        </div>
        <Button
          className="w-full sm:w-auto"
          disabled={!report || loading || exporting}
          onClick={() => void download()}
        >
          <Download />
          {exporting ? "Exportando..." : "Exportar Excel"}
        </Button>
      </header>
      <div
        className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
        aria-label={translate("Tipo de reporte")}
      >
        {Object.entries(reportTypes).map(([type, label]) => (
          <Button
            key={type}
            className="min-w-0 whitespace-normal px-2 text-center sm:px-4"
            variant={query.type === type ? "default" : "outline"}
            aria-pressed={query.type === type}
            onClick={() => setQuery({ ...query, type: type as ReportType })}
          >
            {translate(label)}
          </Button>
        ))}
      </div>
      <form
        onSubmit={apply}
        className="grid w-full grid-cols-1 items-end gap-3 rounded-lg border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:gap-4"
      >
        <label className="min-w-0 text-sm font-medium">
          <T text="Desde" />
          <input
            required
            type="date"
            min="1900-01-01"
            max={to || activityToday()}
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            className="mt-1 block w-full min-w-0 rounded-md border bg-background px-3 py-2"
          />
        </label>
        <label className="min-w-0 text-sm font-medium">
          <T text="Hasta" />
          <input
            required
            type="date"
            min={from || "1900-01-01"}
            max={activityToday()}
            value={to}
            onChange={(event) => setTo(event.target.value)}
            className="mt-1 block w-full min-w-0 rounded-md border bg-background px-3 py-2"
          />
        </label>
        <Button className="w-full sm:w-auto" type="submit" disabled={loading}>
          <T text="Generar reporte" />
        </Button>
      </form>
      {error && (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {translate(error)}
        </p>
      )}
      {loading && (
        <p role="status" className="py-12 text-center text-muted-foreground">
          <T text="Consultando los registros de la granja..." />
        </p>
      )}
      {!loading && report && (
        <>
          <div>
            <h2 className="text-xl font-semibold">{report.title}</h2>
            <p className="text-sm text-muted-foreground">
              {report.from} <T text="al" /> {report.to} <T text="· Generado" />{" "}
              {new Date(report.generatedAt).toLocaleString(locale, {
                timeZone: "America/La_Paz",
              })}
            </p>
          </div>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {report.metrics.map((metric) => (
              <article
                key={metric.label}
                className="rounded-lg border bg-card p-5"
              >
                <p className="text-sm text-muted-foreground">
                  {translate(metric.label)}
                </p>
                <p className="mt-2 text-2xl font-semibold">
                  {metric.value.toLocaleString(locale, {
                    maximumFractionDigits: 2,
                  })}{" "}
                  <span className="text-base">{metric.unit}</span>
                </p>
              </article>
            ))}
          </section>
          <section className="space-y-2 rounded-lg border bg-muted/30 p-4">
            <h3 className="text-sm font-semibold">
              <T text="Alcance de este reporte" />
            </h3>
            {report.notes.map((note) => (
              <p key={note} className="text-sm text-muted-foreground">
                {note}
              </p>
            ))}
          </section>
          {report.series.length > 0 &&
            report.series.some((item) => item.value > 0) && (
              <section className="rounded-lg border bg-card p-5">
                <h3 className="mb-4 flex items-center gap-2 font-semibold">
                  <BarChart3 className="h-4 w-4 text-primary" />
                  {report.type === "evolution"
                    ? translate("Peso promedio por mes (kg)")
                    : report.type === "ranking"
                      ? translate("Diez mayores pesos (kg)")
                      : translate("Resumen de registros")}
                </h3>
                <div className="max-h-80 space-y-3 overflow-y-auto">
                  {report.series.map((item, index) => (
                    <div
                      key={`${item.label}-${index}`}
                      className="grid grid-cols-[minmax(6rem,1fr)_2fr_auto] items-center gap-3 text-sm"
                    >
                      <span className="break-words">
                        {translate(item.label)}
                      </span>
                      <div className="h-3 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${(item.value / max) * 100}%` }}
                        />
                      </div>
                      <span>{item.value.toLocaleString(locale)}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          <section className="overflow-hidden rounded-lg border bg-card">
            <h3 className="border-b p-4 font-semibold">
              <T text="Detalle ·" /> {report.rows.length} <T text="registros" />
            </h3>
            {report.rows.length === 0 ? (
              <p className="p-10 text-center text-sm text-muted-foreground">
                <T text="No hay registros para este reporte en el período seleccionado." />
              </p>
            ) : (
              <>
                <div className="max-w-full overflow-x-auto overscroll-x-contain">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-muted/40">
                      <tr>
                        <th
                          scope="col"
                          className="sticky left-0 z-10 min-w-32 bg-muted/40 px-3 py-3"
                        >
                          <span className="sr-only">
                            <T text="Ver detalle" />
                          </span>
                        </th>
                        {report.columns.map((column) => (
                          <th
                            key={column.key}
                            scope="col"
                            className="whitespace-nowrap px-4 py-3 font-medium"
                          >
                            {column.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {report.rows
                        .slice((page - 1) * 20, page * 20)
                        .map((row, index) => (
                          <tr key={(page - 1) * 20 + index} className="border-t">
                            <td className="sticky left-0 z-10 bg-card px-3 py-2">
                              <Button
                                type="button"
                                variant="outline"
                                className="min-h-11 whitespace-nowrap px-3"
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
                                {row[column.key] === null ||
                                row[column.key] === undefined ? (
                                  <span className="text-muted-foreground">
                                    <T text="Sin datos" />
                                  </span>
                                ) : typeof row[column.key] === "number" ? (
                                  Number(row[column.key]).toLocaleString(locale)
                                ) : (
                                  row[column.key]
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex items-center justify-end gap-3 border-t p-3">
                  <Button
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                  >
                    <T text="Anterior" />
                  </Button>
                  <span className="text-sm">
                    {page} / {pageCount}
                  </span>
                  <Button
                    variant="outline"
                    disabled={page >= pageCount}
                    onClick={() => setPage(page + 1)}
                  >
                    <T text="Siguiente" />
                  </Button>
                </div>
              </>
            )}
          </section>
          <Dialog
            open={selectedDetail !== null}
            onOpenChange={(open) => {
              if (!open) setSelectedDetail(null);
            }}
          >
            <DialogPopup className="flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl flex-col overflow-hidden p-0">
              <div className="shrink-0 border-b p-4 pr-12">
                <DialogTitle className="break-words">
                  <T text="Ver detalle" />
                </DialogTitle>
              </div>
              <dl className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                {selectedDetail?.columns.map((column) => {
                  const value = selectedDetail.row[column.key];
                  return (
                    <div
                      key={column.key}
                      className="grid gap-1 border-b pb-3 last:border-0 sm:grid-cols-[minmax(8rem,0.8fr)_minmax(0,1.2fr)] sm:gap-4"
                    >
                      <dt className="text-sm font-medium text-muted-foreground">
                        {column.label}
                      </dt>
                      <dd className="min-w-0 break-words text-sm [overflow-wrap:anywhere]">
                        {value === null || value === undefined ? (
                          <T text="Sin datos" />
                        ) : typeof value === "number" ? (
                          value.toLocaleString(locale)
                        ) : (
                          value
                        )}
                      </dd>
                    </div>
                  );
                })}
              </dl>
              <div className="shrink-0 border-t p-4">
                <Button
                  type="button"
                  className="w-full sm:w-auto"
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
      <details className="rounded-lg border bg-card">
        <summary className="cursor-pointer p-4 font-semibold">
          <FileText className="mr-2 inline h-4 w-4" />
          <T text="Documentos de campo de la granja" />
        </summary>
        <StaffReportsWorkspace />
      </details>
    </div>
  );
}
