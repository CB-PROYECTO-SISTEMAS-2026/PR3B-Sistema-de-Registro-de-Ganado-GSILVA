"use client";
import { useLocale } from "next-intl";
import { T, useT } from "@/i18n/LanguageProvider";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Download,
  EllipsisVertical,
  FileText,
  LoaderCircle,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { ApiError } from "@/lib/api/client";
import {
  deleteReportRequest,
  downloadReportRequest,
  listReportsRequest,
  uploadReportRequest,
  type ReportFile,
} from "../api";

const ACCEPTED_REPORTS = ".pdf,.xlsx,.xls,.csv,.doc,.docx,.jpg,.jpeg,.png";
const MAX_REPORT_SIZE = 25 * 1024 * 1024;

function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function StaffReportsWorkspace({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const locale = useLocale();
  const translate = useT();
  const { token, user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [reports, setReports] = useState<ReportFile[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [activeReportId, setActiveReportId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      setReports(await listReportsRequest(token));
      setError(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudieron cargar los reportes.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  function selectFile(nextFile?: File) {
    setFile(nextFile ?? null);
    setNotice(null);
    if (nextFile) {
      setTitle((current) => current || nextFile.name.replace(/\.[^.]+$/, ""));
      setError(
        nextFile.size > MAX_REPORT_SIZE
          ? "El archivo supera el límite de 25 MB."
          : null,
      );
    }
  }

  async function handleUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !file) {
      setError("Selecciona un archivo antes de subirlo.");
      return;
    }
    if (file.size > MAX_REPORT_SIZE) {
      setError("El archivo supera el límite de 25 MB.");
      return;
    }
    setIsUploading(true);
    setError(null);
    setNotice(null);
    try {
      await uploadReportRequest(token, file, title.trim(), description.trim());
      setTitle("");
      setDescription("");
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setNotice("Reporte subido correctamente.");
      await loadReports();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "No se pudo subir el reporte.",
      );
    } finally {
      setIsUploading(false);
    }
  }

  async function handleDownload(report: ReportFile) {
    if (!token) return;
    setActiveReportId(report.id);
    setError(null);
    try {
      await downloadReportRequest(token, report);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo descargar el reporte.",
      );
    } finally {
      setActiveReportId(null);
    }
  }

  async function handleDelete(report: ReportFile) {
    if (
      !token ||
      !window.confirm(translate(`¿Eliminar el reporte “${report.title}”?`))
    )
      return;
    setActiveReportId(report.id);
    setError(null);
    try {
      await deleteReportRequest(token, report.id);
      setReports((current) => current.filter((item) => item.id !== report.id));
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo eliminar el reporte.",
      );
    } finally {
      setActiveReportId(null);
    }
  }

  return (
    <div
      className={
        embedded
          ? "space-y-4 p-3 sm:space-y-5 sm:p-4"
          : "mx-auto max-w-6xl space-y-4 px-4 py-6 sm:space-y-6 sm:px-6 sm:py-8"
      }
    >
      {!embedded && (
        <header className="min-w-0">
          <p className="text-xs font-medium text-primary sm:text-sm">
            <T text="Reportes de campo" />
          </p>
          <h1 className="mt-1 text-lg font-semibold tracking-tight sm:text-xl md:text-2xl">
            <T text="Reportes" />
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:mt-2 sm:text-sm">
            <T text="Comparte documentos y consulta los que ya registraste." />
          </p>
        </header>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {translate(error)}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm text-primary"
        >
          {translate(notice)}
        </p>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[0.95fr_1.05fr] lg:gap-5">
        <form
          onSubmit={handleUpload}
          className="space-y-4 rounded-2xl border bg-card p-3 shadow-sm sm:p-5"
        >
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-primary/10 p-2.5 text-primary">
              <Upload className="size-4 sm:size-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold sm:text-base">
                <T text="Subir un reporte" />
              </h2>
              <p className="text-xs text-muted-foreground sm:text-sm">
                <T text="PDF, Excel, CSV, Word o imagen · hasta 25 MB" />
              </p>
            </div>
          </div>
          <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed bg-muted/20 p-4 text-center transition-colors hover:bg-muted/40 active:bg-muted/50 sm:min-h-36 sm:gap-3">
            <FileText className="size-6 text-muted-foreground sm:size-7" />
            <span className="break-all text-sm font-medium">
              {file?.name ?? translate("Selecciona un archivo")}
            </span>
            <span className="text-xs text-muted-foreground">
              {file
                ? formatFileSize(file.size)
                : translate("Busca el documento en tu dispositivo")}
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_REPORTS}
              className="sr-only"
              onChange={(event) => selectFile(event.target.files?.[0])}
            />
          </label>
          <label className="block text-sm font-medium">
            <T text="Nombre del reporte" />
            <input
              required
              maxLength={120}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border bg-background px-3 text-sm font-normal"
              placeholder={translate("Ej. Registro sanitario de octubre")}
            />
          </label>
          <label className="block text-sm font-medium">
            <T text="Descripción" />{" "}
            <span className="font-normal text-muted-foreground">
              <T text="(opcional)" />
            </span>
            <textarea
              maxLength={1000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="mt-1.5 min-h-20 w-full rounded-xl border bg-background p-3 text-sm font-normal"
              placeholder={translate(
                "Añade contexto para la administración...",
              )}
            />
          </label>
          <Button
            type="submit"
            disabled={isUploading || !file || file.size > MAX_REPORT_SIZE}
            className="h-11 w-full rounded-xl"
          >
            {isUploading ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" />
                <T text="Subiendo..." />
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                <T text="Subir reporte" />
              </>
            )}
          </Button>
        </form>
        <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b p-3 sm:p-5">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold sm:text-base">
                {user?.role === "OWNER"
                  ? translate("Documentos de la granja")
                  : translate("Mis reportes")}
              </h2>
              <p className="text-xs text-muted-foreground sm:text-sm">
                {reports.length} <T text="archivo(s) guardados" />
              </p>
            </div>
            <FileText className="size-5 shrink-0 text-primary" />
          </div>
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 p-8 text-sm text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" />
              <T text="Cargando reportes..." />
            </div>
          ) : reports.length === 0 ? (
            <div className="flex min-h-40 flex-col items-center justify-center px-5 text-center sm:min-h-52">
              <FileText className="mb-3 size-8 text-muted-foreground/60" />
              <p className="text-sm font-medium">
                <T text="Aún no hay reportes" />
              </p>
              <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                <T text="Los archivos que subas aparecerán aquí." />
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {reports.map((report) => (
                <article
                  key={report.id}
                  className="flex items-start justify-between gap-2 p-3 sm:gap-3 sm:p-4"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:gap-3">
                    <span className="rounded-xl bg-muted p-2 text-muted-foreground">
                      <FileText className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="break-words text-sm font-medium">
                        {report.title}
                      </h3>
                      <p className="mt-0.5 break-words text-[11px] leading-relaxed text-muted-foreground sm:text-xs">
                        {user?.role === "OWNER"
                          ? `${report.UploadedBy.firstName} ${report.UploadedBy.lastName} · `
                          : ""}
                        {report.fileName} · {formatFileSize(report.fileSize)} ·{" "}
                        {new Date(report.registerDate).toLocaleDateString(
                          locale,
                        )}
                      </p>
                      {report.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                          {report.description}
                        </p>
                      )}
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      aria-label={`${translate("Acciones")} · ${report.title}`}
                      title={translate("Acciones")}
                      disabled={activeReportId === report.id}
                      className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50 sm:size-8 sm:rounded-lg"
                    >
                      <EllipsisVertical className="size-4" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="min-w-36">
                      <DropdownMenuItem
                        disabled={activeReportId === report.id}
                        onClick={() => void handleDownload(report)}
                      >
                        <Download />
                        <T text="Descargar" />
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        variant="destructive"
                        disabled={activeReportId === report.id}
                        onClick={() => void handleDelete(report)}
                      >
                        <Trash2 />
                        <T text="Eliminar" />
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
