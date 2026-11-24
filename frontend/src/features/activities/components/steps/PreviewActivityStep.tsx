"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { useContext, useEffect, useState } from "react";
import { PowerSyncContext } from "@powersync/react";
import { AlertTriangle } from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { farmIdOf } from "@/features/auth/farm";
import type { StaffUser } from "@/features/users/api";
import { isStaffActive, loadFarmStaff } from "@/features/users/db";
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
  const translate = useT();
  const { token, user } = useAuth();
  const db = useContext(PowerSyncContext);
  const [staff, setStaff] = useState<StaffUser[]>([]);

  useEffect(() => {
    if (user?.role !== "OWNER" || !user) return;
    let cancelled = false;
    const offline = typeof navigator !== "undefined" && !navigator.onLine;
    void loadFarmStaff({
      db,
      token,
      farmId: farmIdOf(user),
      offline,
    })
      .then((items) => {
        if (!cancelled) {
          setStaff(items.filter((item) => isStaffActive(item.status)));
        }
      })
      .catch(() => {
        if (!cancelled) setStaff([]);
      });
    return () => {
      cancelled = true;
    };
  }, [token, user, db]);

  const responsibleId =
    fields.responsibleId?.trim() ||
    (user?.role !== "OWNER" ? user?.id?.trim() : "") ||
    "";
  const resolvedResponsible =
    responsibleLabel ||
    (() => {
      if (!responsibleId) return translate("Sin asignar");
      if (user?.id === responsibleId) {
        return `${user.firstName} ${user.lastName}`.trim();
      }
      const person = staff.find((item) => item.id === responsibleId);
      if (person) {
        return `${person.firstName} ${person.lastName}`.trim();
      }
      return translate("Asignado");
    })();

  return (
    <div className="space-y-4">
      <div className="rounded-lg border p-4">
        <h3 className="mb-3 text-sm font-semibold">
          {assignOnly
            ? translate("Resumen de la asignación")
            : translate("Resumen")}
        </h3>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">
              <T text="Tipo" />
            </dt>
            <dd className="font-medium">{translate(typeLabel)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">
              <T text="Título" />
            </dt>
            <dd className="font-medium">{fields.title.trim() || "—"}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground">
              <T text="Descripción" />
            </dt>
            <dd className="whitespace-pre-wrap">
              {fields.description?.trim() || "—"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">
              <T text="Prioridad" />
            </dt>
            <dd>{translate(priorityLabels[fields.priority])}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">
              <T text="Fecha de expiración" />
            </dt>
            <dd>{fields.expirationDate || translate("Sin fecha")}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground">
              <T text="Responsable" />
            </dt>
            <dd>{resolvedResponsible}</dd>
          </div>
        </dl>
      </div>

      {assignOnly ? (
        <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm">
          <T text="Se creará una tarea" />{" "}
          <strong>
            <T text="pendiente" />
          </strong>
          <T text=". El responsable deberá completar los datos del registro (animales, dosis, etc.) cuando la ejecute." />
        </div>
      ) : (
        <div className="rounded-lg border p-4">
          <h3 className="mb-3 text-sm font-semibold">
            <T text="Detalle del registro" />
          </h3>
          <div className="text-sm text-muted-foreground">{specificSummary}</div>
        </div>
      )}

      <div className="flex gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-foreground">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
        <p>
          {assignOnly
            ? translate(
                "El responsable verá esta tarea en Mis tareas cuando ambos hayan sincronizado (conexión a internet).",
              )
            : translate(
                "El responsable asignado solo verá esta tarea cuando vos hayas sincronizado (reconexión a internet) y él también esté conectado.",
              )}
          {offline
            ? translate(
                " Estás sin conexión: el registro quedará pendiente de sincronizar.",
              )
            : null}
        </p>
      </div>
    </div>
  );
}
