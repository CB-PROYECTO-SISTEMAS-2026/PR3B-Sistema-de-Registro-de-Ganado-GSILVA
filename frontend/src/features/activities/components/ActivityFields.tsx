"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { useContext, useEffect, useState } from "react";
import { PowerSyncContext } from "@powersync/react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { farmIdOf } from "@/features/auth/farm";
import type { StaffUser } from "@/features/users/api";
import { isStaffActive, loadFarmStaff } from "@/features/users/db";
import type { ActivityPayload } from "../api";
import { activityToday, deadlineMaximum } from "../dates";

export type ActivityFieldsValue = Omit<ActivityPayload, "category"> & { registrationMode?: "plan" | "record" };
export const emptyActivityFields: ActivityFieldsValue = {
  title: "",
  description: "",
  priority: "MEDIUM",
  expirationDate: "",
  responsibleId: "",
  registrationMode: "plan",
};
export type ActivityFieldsUpdate = Omit<
  ActivityFieldsValue,
  "description" | "expirationDate" | "responsibleId"
> & {
  description?: string | null;
  expirationDate?: string | null;
  responsibleId?: string | null;
};
export function activityFieldsUpdate(
  value: ActivityFieldsValue,
): ActivityFieldsUpdate {
  const { registrationMode, ...fields } = value;
  void registrationMode;
  return {
    ...fields,
    title: value.title.trim(),
    description: value.description?.trim() || null,
    expirationDate: value.expirationDate || null,
    responsibleId: value.responsibleId || null,
  };
}
export function activityFieldsPayload(value: ActivityFieldsValue) {
  const { registrationMode, ...fields } = value;
  void registrationMode;
  return {
    ...fields,
    title: value.title.trim(),
    description: value.description?.trim() || undefined,
    expirationDate: value.expirationDate || undefined,
    responsibleId: value.responsibleId || undefined,
  };
}

export function ActivityFields({
  value,
  onChange,
  existingExpirationDate,
}: {
  value: ActivityFieldsValue;
  onChange: (value: ActivityFieldsValue) => void;
  existingExpirationDate?: string;
}) {
  const translate = useT();
  const { token, user } = useAuth();
  const db = useContext(PowerSyncContext);
  const offline = typeof navigator !== "undefined" && !navigator.onLine;
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    if (user?.role !== "OWNER" || !user) return;
    const currentUser = user;
    let cancelled = false;
    async function loadStaff() {
      try {
        const items = await loadFarmStaff({
          db,
          token,
          farmId: farmIdOf(currentUser),
          offline,
        });
        if (!cancelled) {
          setStaff(
            items.filter(
              (item) =>
                isStaffActive(item.status) && item.id !== currentUser.id,
            ),
          );
          setError(
            items.filter((item) => item.id !== currentUser.id).length === 0 &&
              offline
              ? "Sin personal sincronizado. Conéctate una vez para cargar responsables."
              : "",
          );
        }
      } catch {
        if (!cancelled) {
          setStaff([]);
          setError(
            offline
              ? "Sin personal sincronizado. Conéctate una vez para cargar responsables."
              : "No se pudieron cargar los responsables.",
          );
        }
      }
    }
    void loadStaff();
    return () => {
      cancelled = true;
    };
  }, [token, user, db, offline]);

  // Trabajador: el select muestra su nombre, pero hay que persistir responsibleId en el estado.
  useEffect(() => {
    if (!user?.id || user.role === "OWNER") return;
    if (value.responsibleId === user.id) return;
    onChange({ ...value, responsibleId: user.id });
  }, [user?.id, user?.role, value.responsibleId]); // eslint-disable-line react-hooks/exhaustive-deps -- solo sincronizar responsibleId
  const inputClass =
    "mt-1.5 w-full rounded-md border bg-background px-3 py-2 font-normal";
  return (
    <fieldset className="space-y-4 rounded-lg border p-4">
      <legend className="px-2 text-sm font-semibold">
        <T text="Datos de la actividad" />
      </legend>
      {value.registrationMode && <label className="block text-sm font-medium">¿Qué deseas hacer?
        <select className={inputClass} value={value.registrationMode} onChange={e => onChange({ ...value, registrationMode: e.target.value as "plan" | "record" })}>
          <option value="plan">Planificar tarea pendiente</option>
          <option value="record">Registrar actividad ya realizada</option>
        </select>
        <span className="mt-1 block text-xs font-normal text-muted-foreground">Planificar guarda una tarea pendiente, incluso si te la asignas a ti. Registrar una actividad realizada guarda el resultado y la completa.</span>
      </label>}
      <label className="block text-sm font-medium">
        <T text="Título *" />
        <input
          required
          value={value.title}
          onChange={(e) => onChange({ ...value, title: e.target.value })}
          className={inputClass}
        />
      </label>
      <label className="block text-sm font-medium">
        <T text="Descripción" />
        <textarea
          value={value.description ?? ""}
          onChange={(e) => onChange({ ...value, description: e.target.value })}
          className={inputClass}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">
          <T text="Prioridad" />
          <select
            value={value.priority}
            onChange={(e) =>
              onChange({
                ...value,
                priority: e.target.value as ActivityFieldsValue["priority"],
              })
            }
            className={inputClass}
          >
            <option value="LOW">
              <T text="Baja" />
            </option>
            <option value="MEDIUM">
              <T text="Media" />
            </option>
            <option value="HIGH">
              <T text="Alta" />
            </option>
          </select>
        </label>
        <label className="text-sm font-medium">
          <T text="Fecha de expiración" />
          <input
            type="date"
            min={activityToday()}
            max={deadlineMaximum()}
            value={value.expirationDate ?? ""}
            onChange={(e) => {
              const next = e.target.value;
              if (next && next < activityToday()) return;
              onChange({ ...value, expirationDate: next });
            }}
            className={inputClass}
          />
        </label>
        {user?.role === "OWNER" ? (
          <label className="text-sm font-medium sm:col-span-2">
            <T text="Responsable" />
            <select
              value={value.responsibleId ?? ""}
              onChange={(e) =>
                onChange({ ...value, responsibleId: e.target.value })
              }
              className={inputClass}
            >
              <option value="">
                <T text="Sin asignar" />
              </option>
              {user && (
                <option value={user.id}>
                  {user.firstName} {user.lastName}
                </option>
              )}
              {staff.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.firstName} {item.lastName}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {translate(error)}
        </p>
      )}
    </fieldset>
  );
}
