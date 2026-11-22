"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { PowerSyncContext } from "@powersync/react";
import { AlertTriangle, CheckCircle2, Download, Upload } from "lucide-react";
import { useContext, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { farmIdOf } from "@/features/auth/farm";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { usePlanLimits } from "@/features/billing/hooks/usePlanLimits";
import { downloadLocalAnimalTemplate, importAnimalsLocally } from "../excel";
import type { ImportReport } from "../types";

interface BulkImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: () => void;
}

export function BulkImportDialog({
  open,
  onOpenChange,
  onImported,
}: BulkImportDialogProps) {
  const translate = useT();
  const db = useContext(PowerSyncContext);
  const { user } = useAuth();
  const { check: checkLimit } = usePlanLimits();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  function resetState() {
    setReport(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleDownloadTemplate() {
    if (!db) return;
    setIsDownloading(true);
    setError(null);
    try {
      await downloadLocalAnimalTemplate(db);
    } catch {
      setError("No se pudo generar la plantilla local.");
    } finally {
      setIsDownloading(false);
    }
  }

  async function handleUpload() {
    if (!db || !user) return;
    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      setError("Seleccione un archivo Excel (.xlsx) para subir.");
      return;
    }
    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      setError("El archivo debe ser un Excel (.xlsx).");
      return;
    }

    setIsUploading(true);
    setError(null);
    setReport(null);
    try {
      const planLimit = await checkLimit("animals");
      if (!planLimit.allowed) {
        setError(planLimit.message);
        return;
      }
      const result = await importAnimalsLocally(
        db,
        farmIdOf(user),
        file,
        planLimit,
      );
      setReport(result);
      if (result.successCount > 0) {
        onImported();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo procesar el archivo.",
      );
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resetState();
        onOpenChange(next);
      }}
    >
      <DialogPopup className="max-h-[85vh] overflow-y-auto border-border bg-card">
        <DialogTitle>
          <T text="Carga masiva de animales" />
        </DialogTitle>
        <DialogDescription>
          <T text="La plantilla y la importación se procesan en este dispositivo. Al reconectar, PowerSync sube los animales creados a la base remota." />
        </DialogDescription>

        <div className="mt-5 space-y-5">
          <div className="rounded-lg border border-border p-4">
            <p className="text-sm font-medium">
              <T text="1. Descargue la plantilla" />
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              <T text="Incluye las columnas requeridas y una lista de valores válidos para sexo, categoría, raza, color y estado." />
            </p>
            <Button
              type="button"
              variant="outline"
              className="mt-3"
              disabled={isDownloading || !db}
              onClick={handleDownloadTemplate}
            >
              <Download className="h-4 w-4" />
              {isDownloading
                ? translate("Descargando...")
                : translate("Descargar plantilla")}
            </Button>
          </div>

          <div className="rounded-lg border border-border p-4">
            <p className="text-sm font-medium">
              <T text="2. Suba el archivo completado" />
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              <T text="Solo se aceptan archivos .xlsx con el formato de la plantilla." />
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx"
                className="text-sm text-foreground file:mr-3 file:rounded-md file:border file:border-border file:bg-background file:px-2.5 file:py-1 file:text-sm file:font-medium hover:file:bg-muted"
              />
              <Button
                type="button"
                disabled={isUploading || !db}
                onClick={handleUpload}
              >
                <Upload className="h-4 w-4" />
                {isUploading
                  ? translate("Importando...")
                  : translate("Importar archivo")}
              </Button>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{translate(error)}</span>
            </div>
          )}

          {report && (
            <div className="rounded-lg border border-border p-4">
              <div className="flex items-center gap-2 text-sm font-medium">
                <CheckCircle2 className="h-4 w-4 text-success" />
                {report.successCount} <T text="de" /> {report.totalRows}{" "}
                <T text="animales creados" />
              </div>
              {report.errorCount > 0 && (
                <div className="mt-3">
                  <p className="text-sm font-medium text-destructive">
                    {report.errorCount} <T text="fila(s) con errores:" />
                  </p>
                  <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-sm text-muted-foreground">
                    {report.errors.map((rowError) => (
                      <li key={rowError.row}>
                        <T text="Fila" /> {rowError.row}:{" "}
                        {translate(rowError.reason)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogPopup>
    </Dialog>
  );
}
