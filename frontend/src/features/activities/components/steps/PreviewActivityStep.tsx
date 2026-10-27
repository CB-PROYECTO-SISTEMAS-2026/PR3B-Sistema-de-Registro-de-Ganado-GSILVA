"use client";

import { AlertTriangle } from "lucide-react";
import type { ActivityFieldsValue } from "../ActivityFields";

const priorityLabels = { LOW: "Baja", MEDIUM: "Media", HIGH: "Alta" } as const;

export function PreviewActivityStep({
  typeLabel,
  fields,
  specificSummary,
  offline,
  assignOnly = false,
  responsibleLabel,
}: {
  typeLabel: string;
  fields: ActivityFieldsValue;
  specificSummary?: React.ReactNode;
  offline: boolean;
  /** Solo se crea la tarea PENDING; el responsable completa el registro después. */
  assignOnly?: boolean;
  responsibleLabel?: string;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border p-4">
        <h3 className="mb-3 text-sm font-semibold">
          {assignOnly ? "Resumen de la asignación" : "Resumen"}
        </h3>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Tipo</dt>
            <dd className="font-medium">{typeLabel}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Título</dt>
            <dd className="font-medium">{fields.title.trim() || "—"}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground">Descripción</dt>
            <dd className="whitespace-pre-wrap">{fields.description?.trim() || "—"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Prioridad</dt>
            <dd>{priorityLabels[fields.priority]}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Fecha de expiración</dt>
            <dd>{fields.expirationDate || "Sin fecha"}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground">Responsable</dt>
            <dd>
              {responsibleLabel ||
                (fields.responsibleId ? "Asignado" : "Sin asignar")}
            </dd>
          </div>
        </dl>
      </div>

      {assignOnly ? (
        <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm">
          Se creará una tarea <strong>pendiente</strong>. El responsable deberá
          completar los datos del registro (animales, dosis, etc.) cuando la ejecute.
        </div>
      ) : (
        <div className="rounded-lg border p-4">
          <h3 className="mb-3 text-sm font-semibold">Detalle del registro</h3>
          <div className="text-sm text-muted-foreground">{specificSummary}</div>
        </div>
      )}

      <div className="flex gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-foreground">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
        <p>
          {assignOnly
            ? "El responsable verá esta tarea en Mis tareas cuando ambos hayan sincronizado (conexión a internet)."
            : "El responsable asignado solo verá esta tarea cuando vos hayas sincronizado (reconexión a internet) y él también esté conectado."}
          {offline
            ? " Estás sin conexión: el registro quedará pendiente de sincronizar."
            : null}
        </p>
      </div>
    </div>
  );
}
