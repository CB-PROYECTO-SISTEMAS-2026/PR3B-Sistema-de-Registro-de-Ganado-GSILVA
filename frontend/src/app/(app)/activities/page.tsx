"use client";
import { useLocale } from "next-intl";
import { T, useT } from "@/i18n/LanguageProvider";

import { activityToday, deadlineMaximum } from "@/features/activities/dates";

import { PowerSyncContext } from "@powersync/react";
import { useCallback, useContext, useEffect, useState } from "react";
import {
  Activity as ActivityIcon,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  EllipsisVertical,
  Pencil,
  Plus,
  RotateCcw,
  Syringe,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { ApiError } from "@/lib/api/client";
import {
  Activity,
  ActivityCategory,
  ActivityPayload,
  ActivityPriority,
  createActivity,
  deleteActivity,
  listActivities,
  updateActivity,
} from "@/features/activities/api";
import { listStaff, StaffUser } from "@/features/users/api";
import { ActivityRegistrationDialog } from "@/features/activities/components/ActivityRegistrationDialog";
import { EditSpecializedActivityDialog } from "@/features/activities/components/EditSpecializedActivityDialog";
import { ReproductiveRegistrationDialog } from "@/features/activities/components/ReproductiveRegistrationDialog";
import { useActivities } from "@/features/activities/hooks/useActivities";
import {
  deleteActivityRecord,
  insertActivity,
  updateActivityRecord,
} from "@/features/herd/db";

const categoryLabels: Record<ActivityCategory, string> = {
  WEIGHING: "Pesaje",
  PREGNANCY_CHECK: "Tacto",
  VACCINATION: "Vacunacion",
  CALVING: "Parto",
  INSEMINATION: "Inseminación Artificial",
};
const priorityLabels: Record<ActivityPriority, string> = {
  LOW: "Baja",
  MEDIUM: "Media",
  HIGH: "Alta",
};

export default function ActivitiesPage() {
  const locale = useLocale();
  const translate = useT();
  const db = useContext(PowerSyncContext);
  const { token, user } = useAuth();
  const [useRemote, setUseRemote] = useState(false);
  const [remoteActivities, setActivities] = useState<Activity[]>([]);
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [filters, setFilters] = useState({
    priority: "",
    category: "",
    mine: "",
  });
  const [showForm, setShowForm] = useState(false);
  const [editingActivityId, setEditingActivityId] = useState<string | null>(
    null,
  );
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [reproductiveOpen, setReproductiveOpen] = useState(false);
  const [completingActivity, setCompletingActivity] = useState<Activity | null>(
    null,
  );
  const [editingSpecializedActivity, setEditingSpecializedActivity] =
    useState<Activity | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<ActivityPayload>({
    title: "",
    description: "",
    priority: "MEDIUM",
    category: "VACCINATION",
    expirationDate: "",
    responsibleId: "",
  });

  const { activities: localActivities } = useActivities(filters);
  const activities = useRemote || !db ? remoteActivities : localActivities;
  useEffect(() => {
    const target = window.location.hash.slice(1);
    if (target.startsWith("activity-")) document.getElementById(target)?.scrollIntoView({ block: "center" });
  }, [activities]);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const items = await listActivities(
        token,
        Object.fromEntries(
          Object.entries({
            ...filters,
            ...(user?.role === "OWNER" ? {} : { mine: "true" }),
          }).filter(([, value]) => value),
        ),
      );
      setActivities(items);
      setUseRemote(true);
      setError(null);
      if (user?.role === "OWNER") {
        const users = await listStaff(token);
        setStaff(users.filter((item) => item.status === "ACTIVE"));
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 0) setUseRemote(false);
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudieron cargar las actividades",
      );
    }
  }, [token, filters, user]);
  useEffect(() => {
    void load();
    const offline = () => setUseRemote(false);
    window.addEventListener("online", load);
    window.addEventListener("offline", offline);
    return () => {
      window.removeEventListener("online", load);
      window.removeEventListener("offline", offline);
    };
  }, [load]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!user || !form.title.trim()) return;
    const originalDate = activities
      .find((item) => item.id === editingActivityId)
      ?.expirationDate?.slice(0, 10);
    if (
      form.expirationDate &&
      form.expirationDate !== originalDate &&
      (form.expirationDate < activityToday() ||
        form.expirationDate > deadlineMaximum())
    ) {
      setError(
        "La fecha límite debe estar entre hoy y el 31 de diciembre del año actual.",
      );
      return;
    }
    try {
      const payload = {
        ...form,
        title: form.title.trim(),
        description: form.description || undefined,
        expirationDate: form.expirationDate || undefined,
        responsibleId: form.responsibleId || undefined,
      };
      if (db && (!token || !navigator.onLine)) {
        const now = new Date().toISOString();
        if (editingActivityId) {
          await updateActivityRecord(db, editingActivityId, {
            title: payload.title,
            description: payload.description ?? null,
            priority: payload.priority,
            category: payload.category,
            expirationDate: payload.expirationDate ?? null,
            responsibleId: payload.responsibleId ?? user.id,
          });
        } else {
          await insertActivity(db, {
            id: crypto.randomUUID(),
            title: payload.title,
            description: payload.description ?? null,
            priority: payload.priority,
            category: payload.category,
            status: "PENDING",
            expirationDate: payload.expirationDate ?? null,
            registerDate: now,
            updateDate: now,
            userId: user.id,
            responsibleId: payload.responsibleId ?? user.id,
            animalId: null,
            corralId: null,
          });
        }
      } else if (token) {
        if (editingActivityId) {
          await updateActivity(token, editingActivityId, payload);
        } else {
          await createActivity(token, payload);
        }
      } else {
        setError(
          "Sin conexión y sin base local. Reintenta cuando vuelva la señal.",
        );
        return;
      }
      setForm({
        title: "",
        description: "",
        priority: "MEDIUM",
        category: "VACCINATION",
        expirationDate: "",
        responsibleId: "",
      });
      setShowForm(false);
      setEditingActivityId(null);
      await load();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "No se pudo crear la actividad",
      );
    }
  }

  function complete(item: Activity) {
    if (item.status !== "PENDING") return;
    const hasClinical = Boolean(
      item.Vaccination || item.Weighting || item.Breeding || item.Calving || item.PregnancyCheck || item.PregnancyLoss,
    );
    if (hasClinical) { void changeTaskStatus(item, "COMPLETED"); return; }
    setCompletingActivity(item);
    if (item.category === "CALVING" || item.category === "PREGNANCY_CHECK") {
      setReproductiveOpen(true);
    } else {
      setRegistrationOpen(true);
    }
  }
  async function changeTaskStatus(item: Activity, status: "PENDING" | "COMPLETED") {
    if (!token) return;
    let completionObservation: string | undefined;
    if (status === "PENDING") {
      if (!window.confirm("¿Reabrir esta tarea como pendiente? Se conservarán los datos registrados para que puedas revisarlos y confirmar su realización.")) return;
    } else {
      const note = window.prompt("Confirma que la actividad se realizó. Puedes dejar observaciones del resultado (opcional):", "");
      if (note === null) return;
      completionObservation = note.trim() || undefined;
    }
    try {
      await updateActivity(token, item.id, { status, completionObservation });
      window.dispatchEvent(new Event("arreo:activities-changed"));
      await load();
    } catch (err) { setError(err instanceof ApiError ? err.message : "No se pudo actualizar la tarea."); }
  }
  async function remove(id: string) {
    if (!window.confirm("Eliminar esta actividad?")) return;
    if (db && (!token || !navigator.onLine)) {
      try {
        await deleteActivityRecord(db, id);
      } catch {
        setError("No se pudo eliminar");
      }
      return;
    }
    if (!token) return;
    try {
      await deleteActivity(token, id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo eliminar");
    }
  }

  function edit(item: Activity) {
    if (item.Vaccination || item.Weighting || item.Breeding) {
      setEditingSpecializedActivity(item);
      return;
    }
    setEditingActivityId(item.id);
    setForm({
      title: item.title,
      description: item.description ?? "",
      priority: item.priority,
      category: item.category,
      expirationDate: item.expirationDate?.slice(0, 10) ?? "",
      responsibleId: item.responsibleId ?? "",
    });
    setShowForm(true);
    setError(null);
  }

  if (user?.role === "PARTNER") {
    return (
      <ReadOnlyActivities activities={activities} error={translate(error)} />
    );
  }

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const thirtyDaysAgo = new Date(now);
  thirtyDaysAgo.setDate(now.getDate() - 30);
  const sevenDaysAgo = new Date(now);
  sevenDaysAgo.setDate(now.getDate() - 7);
  const recentActivities = activities.filter(
    (item) => item.registerDate && new Date(item.registerDate) >= thirtyDaysAgo,
  ).length;
  const reproductiveThisMonth = activities.filter(
    (item) =>
      (item.category === "PREGNANCY_CHECK" ||
        item.category === "INSEMINATION") &&
      item.registerDate &&
      new Date(item.registerDate) >= monthStart,
  ).length;
  const vaccinationsThisWeek = activities.filter(
    (item) =>
      item.category === "VACCINATION" &&
      item.registerDate &&
      new Date(item.registerDate) >= sevenDaysAgo,
  ).length;

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:space-y-6 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-4">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground sm:text-sm">
            <T text="Planificación de la granja" />
          </p>
          <h1 className="text-lg font-semibold tracking-tight sm:text-xl md:text-2xl">
            <T text="Actividades" />
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            <T text="Registro de todas las actividades del ganado" />
          </p>
        </div>
        <Button
          size="sm"
          className="h-8 w-full text-xs sm:text-sm md:w-auto"
          onClick={() => setRegistrationOpen(true)}
        >
          <Plus className="h-4 w-4" />
          <T text="Registrar Actividad" />
        </Button>
      </div>
      <ActivityRegistrationDialog
        open={registrationOpen}
        onOpenChange={(open) => {
          setRegistrationOpen(open);
          if (!open) setCompletingActivity(null);
        }}
        onSuccess={load}
        pendingActivity={
          completingActivity &&
          completingActivity.category !== "CALVING" &&
          completingActivity.category !== "PREGNANCY_CHECK"
            ? completingActivity
            : null
        }
      />
      <ReproductiveRegistrationDialog
        open={reproductiveOpen}
        onOpenChange={(open) => {
          setReproductiveOpen(open);
          if (!open) setCompletingActivity(null);
        }}
        onSuccess={load}
        onOpenInsemination={() => {
          setReproductiveOpen(false);
          setCompletingActivity(null);
          setRegistrationOpen(true);
        }}
        pendingActivity={
          completingActivity &&
          (completingActivity.category === "CALVING" ||
            completingActivity.category === "PREGNANCY_CHECK")
            ? completingActivity
            : null
        }
      />
      <EditSpecializedActivityDialog
        activity={editingSpecializedActivity}
        onOpenChange={(open) => {
          if (!open) setEditingSpecializedActivity(null);
        }}
        onSuccess={load}
      />
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ActivityMetric
          icon={ActivityIcon}
          label={translate("Act. 30d")}
          value={recentActivities}
          tint="green"
        />
        <ActivityMetric
          icon={TrendingUp}
          label={translate("Tactos (mes)")}
          value={reproductiveThisMonth}
          tint="blue"
        />
        <ActivityMetric
          icon={Syringe}
          label={translate("Vacunas 7d")}
          value={vaccinationsThisWeek}
          tint="green"
        />
        <ActivityMetric
          icon={CalendarDays}
          label={translate("Total de actividades")}
          value={activities.length}
          tint="neutral"
        />
      </section>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible">
        <button
          type="button"
          onClick={() => setFilters({ ...filters, category: "" })}
          className={`shrink-0 rounded-full border px-2.5 py-1 text-xs sm:px-3 sm:py-1.5 sm:text-sm ${filters.category === "" ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground"}`}
        >
          <T text="Todas" />
        </button>
        {Object.entries(categoryLabels).map(([category, label]) => (
          <button
            key={category}
            type="button"
            onClick={() => setFilters({ ...filters, category })}
            className={`shrink-0 rounded-full border px-2.5 py-1 text-xs sm:px-3 sm:py-1.5 sm:text-sm ${filters.category === category ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground"}`}
          >
            {translate(label)}
          </button>
        ))}
      </div>
      {error && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {translate(error)}
        </p>
      )}
      {showForm && (
        <form
          onSubmit={submit}
          className="grid gap-4 rounded-xl border bg-card p-5 md:grid-cols-2"
        >
          <p className="text-sm text-muted-foreground md:col-span-2">
            <T text="Planifica una actividad: indica el título, su prioridad y quién la realizará. La descripción, fecha límite y responsable son opcionales." />
          </p>
          <div className="md:col-span-2">
            <label htmlFor="activity-title" className="text-sm font-medium">
              <T text="Título *" />
            </label>
            <Input
              id="activity-title"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder={translate("Ej. Vacunar lote de terneros")}
            />
          </div>
          <div className="md:col-span-2">
            <label
              htmlFor="activity-description"
              className="text-sm font-medium"
            >
              <T text="Descripción" />
            </label>
            <textarea
              id="activity-description"
              placeholder={translate(
                "Explica el trabajo que se debe realizar y las indicaciones para el responsable.",
              )}
              className="mt-1 min-h-20 w-full rounded-lg border bg-transparent p-2 text-sm"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </div>
          <label className="text-sm font-medium">
            <T text="Prioridad" />
            <select
              className="mt-1 block h-9 w-full rounded-lg border bg-background px-2"
              value={form.priority}
              onChange={(e) =>
                setForm({
                  ...form,
                  priority: e.target.value as ActivityPriority,
                })
              }
            >
              {Object.entries(priorityLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {translate(label)}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs font-normal text-muted-foreground">
              <T text="Alta para trabajo urgente; media o baja según su importancia." />
            </span>
          </label>
          <label className="text-sm font-medium">
            <T text="Categoria" />
            <select
              className="mt-1 block h-9 w-full rounded-lg border bg-background px-2"
              value={form.category}
              onChange={(e) =>
                setForm({
                  ...form,
                  category: e.target.value as ActivityCategory,
                })
              }
            >
              {Object.entries(categoryLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {translate(label)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            <T text="Fecha límite" />
            <Input
              type="date"
              aria-describedby="activity-deadline-help"
              min={
                activities
                  .find((item) => item.id === editingActivityId)
                  ?.expirationDate?.slice(0, 10) === form.expirationDate
                  ? undefined
                  : activityToday()
              }
              max={deadlineMaximum()}
              value={form.expirationDate}
              onChange={(e) =>
                setForm({ ...form, expirationDate: e.target.value })
              }
            />
            <span
              id="activity-deadline-help"
              className="mt-1 block text-xs font-normal text-muted-foreground"
            >
              <T text="Selecciona una fecha entre hoy y el 31 de diciembre del año actual. Las actividades vencidas conservan su fecha al editar otros datos." />
            </span>
          </label>
          <label className="text-sm font-medium">
            <T text="Responsable" />
            <select
              disabled={user?.role !== "OWNER"}
              className="mt-1 block h-9 w-full rounded-lg border bg-background px-2"
              value={form.responsibleId}
              onChange={(e) =>
                setForm({ ...form, responsibleId: e.target.value })
              }
            >
              <option value="">
                <T text="Sin asignar" />
              </option>
              {staff.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.firstName} {person.lastName}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs font-normal text-muted-foreground">
              <T text="Persona encargada de realizar la actividad. Puedes dejarla sin asignar." />
            </span>
          </label>
          <div className="grid grid-cols-1 gap-2 md:col-span-2 md:flex md:justify-end">
            <Button
              type="button"
              variant="outline"
              className="w-full md:w-auto"
              onClick={() => {
                setShowForm(false);
                setEditingActivityId(null);
              }}
            >
              <T text="Cancelar" />
            </Button>
            <Button type="submit" className="w-full md:w-auto">
              {editingActivityId
                ? translate("Guardar cambios")
                : translate("Crear actividad")}
            </Button>
          </div>
        </form>
      )}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:flex-wrap">
        <select
          className="h-9 w-full rounded-lg border bg-background px-3 text-sm lg:w-auto"
          value={filters.priority}
          onChange={(e) => setFilters({ ...filters, priority: e.target.value })}
        >
          <option value="">
            <T text="Todas las prioridades" />
          </option>
          {Object.entries(priorityLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {translate(label)}
            </option>
          ))}
        </select>
        <select
          className="h-9 w-full rounded-lg border bg-background px-3 text-sm lg:w-auto"
          value={filters.category}
          onChange={(e) => setFilters({ ...filters, category: e.target.value })}
        >
          <option value="">
            <T text="Todas las categorias" />
          </option>
          {Object.entries(categoryLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {translate(label)}
            </option>
          ))}
        </select>
        {user?.role === "OWNER" && (
          <select
            className="h-9 w-full rounded-lg border bg-background px-3 text-sm sm:col-span-2 lg:col-span-1 lg:w-auto"
            value={filters.mine}
            onChange={(e) => setFilters({ ...filters, mine: e.target.value })}
          >
            <option value="">
              <T text="Todas las actividades" />
            </option>
            <option value="true">
              <T text="Asignadas a mi" />
            </option>
          </select>
        )}
      </div>
      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center gap-2 border-b p-3 sm:p-4">
          <CalendarDays className="h-4 w-4 shrink-0 text-primary sm:h-5 sm:w-5" />
          <h2 className="min-w-0 truncate text-sm font-semibold sm:text-base">
            <T text="Listado de actividades (" />
            {activities.length})
          </h2>
        </div>
        <div className="divide-y">
          {activities.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground sm:p-10">
              <T text="No hay actividades con estos filtros." />
            </p>
          ) : (
            activities.map((item) => (
              <div
                key={item.id}
                id={`activity-${item.id}`}
                className="flex flex-col gap-3 p-3 sm:p-4 md:flex-row md:items-start md:justify-between md:gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2 md:block">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <h3 className="text-sm font-medium sm:text-base">
                          {item.title}
                        </h3>
                        <span className="rounded-full border px-2 py-0.5 text-[11px] font-semibold sm:text-xs">
                          {item.status === "PENDING"
                            ? translate("Pendiente")
                            : item.status === "COMPLETED"
                              ? translate("Completada")
                              : translate("Cancelada")}
                        </span>
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] sm:text-xs">
                          {translate(categoryLabels[item.category])}
                        </span>
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] sm:text-xs">
                          {translate(priorityLabels[item.priority])}
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0 md:hidden">
                      <ActivityActionsMenu
                        item={item}
                        onEdit={edit}
                        onComplete={complete}
                        onReopen={(activity) =>
                          void changeTaskStatus(activity, "PENDING")
                        }
                        onDelete={(id) => void remove(id)}
                      />
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                    {item.description || translate("Sin descripción")}{" "}
                    {item.expirationDate &&
                      `· Límite: ${new Date(item.expirationDate).toLocaleDateString(locale)}`}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">
                    <T text="Responsable:" />{" "}
                    {item.User_Activity_responsibleIdToUser
                      ? `${item.User_Activity_responsibleIdToUser.firstName} ${item.User_Activity_responsibleIdToUser.lastName}`
                      : translate("Sin asignar")}
                    {item.Animal && ` · Animal: ${item.Animal.tag}`}
                  </p>
                  {item.Vaccination?.VaccinationDetail.map((detail) => (
                    <p
                      key={detail.Vaccine.name}
                      className="mt-1 text-[11px] text-muted-foreground sm:text-xs"
                    >
                      <T text="Vacuna:" />
                      {detail.Vaccine.name}
                      {detail.doseAmount
                        ? ` · Dosis aplicada: ${detail.doseAmount}`
                        : ""}
                    </p>
                  ))}
                  {item.weighting?.details.map((detail) => (
                    <p
                      key={detail.Animal.id}
                      className="mt-1 text-[11px] text-muted-foreground sm:text-xs"
                    >
                      {detail.Animal.tag}: {detail.weight}
                      <T text="kg" />
                      {detail.date
                        ? ` · ${new Date(detail.date).toLocaleDateString(locale)}`
                        : ""}
                      {detail.observation ? ` · ${detail.observation}` : ""}
                    </p>
                  ))}
                  {item.Breeding && (
                    <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">
                      <T text="Toro:" />
                      {item.Breeding.Father?.tag ?? translate("No disponible")}
                      <T text="· Vaca:" />
                      {item.Breeding.Mother.tag}
                      {item.Breeding.dueDate
                        ? ` · Fecha probable de parto: ${new Date(item.Breeding.dueDate).toLocaleDateString(locale)}`
                        : ""}
                    </p>
                  )}
                  {(item.Vaccination?.observation ||
                    item.weighting?.observation ||
                    item.Calving?.observation ||
                    item.PregnancyCheck?.observation ||
                    item.PregnancyLoss?.observation) && (
                    <p className="mt-2 whitespace-pre-wrap text-xs text-muted-foreground sm:text-sm">
                      Observaciones:{" "}
                      {item.Vaccination?.observation ||
                        item.weighting?.observation ||
                        item.Calving?.observation ||
                        item.PregnancyCheck?.observation ||
                        item.PregnancyLoss?.observation}
                    </p>
                  )}
                </div>
                <div className="hidden shrink-0 items-center gap-2 md:flex">
                  {item.status === "PENDING" && (
                    <Button
                      size="sm"
                      variant="outline"
                      title={translate("Completar registro")}
                      onClick={() => complete(item)}
                    >
                      <Check className="h-4 w-4" />
                      <T text="Completar" />
                    </Button>
                  )}
                  {item.status === "COMPLETED" && (
                    <span
                      className="inline-flex size-8 items-center justify-center rounded-md bg-primary/10 text-primary"
                      title={translate("Completada")}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </span>
                  )}
                  <ActivityActionsMenu
                    item={item}
                    onEdit={edit}
                    onComplete={complete}
                    onReopen={(activity) =>
                      void changeTaskStatus(activity, "PENDING")
                    }
                    onDelete={(id) => void remove(id)}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function ActivityActionsMenu({
  item,
  onEdit,
  onComplete,
  onReopen,
  onDelete,
}: {
  item: Activity;
  onEdit: (activity: Activity) => void;
  onComplete: (activity: Activity) => void;
  onReopen: (activity: Activity) => void;
  onDelete: (id: string) => void;
}) {
  const translate = useT();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${translate("Acciones")} · ${item.title}`}
        title={translate("Acciones")}
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <EllipsisVertical className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuItem onClick={() => onEdit(item)}>
          <Pencil />
          <T text="Editar actividad" />
        </DropdownMenuItem>
        {item.status === "PENDING" && (
          <DropdownMenuItem onClick={() => onComplete(item)}>
            <Check />
            <T text="Completar actividad" />
          </DropdownMenuItem>
        )}
        {item.status === "COMPLETED" && (
          <DropdownMenuItem onClick={() => onReopen(item)}>
            <RotateCcw />
            <T text="Reabrir tarea" />
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          variant="destructive"
          onClick={() => onDelete(item.id)}
        >
          <Trash2 />
          <T text="Eliminar" />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ActivityMetric({
  icon: Icon,
  label,
  value,
  tint,
}: {
  icon: typeof ActivityIcon;
  label: string;
  value: number;
  tint: "green" | "blue" | "neutral";
}) {
  const translate = useT();
  const tone =
    tint === "green"
      ? "bg-emerald-500/10 text-emerald-600"
      : tint === "blue"
        ? "bg-blue-500/10 text-blue-600"
        : "bg-muted text-muted-foreground";
  return (
    <div className="rounded-lg border bg-card p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-[11px] font-semibold uppercase text-muted-foreground sm:text-xs">
          {translate(label)}
        </p>
        <span className={`shrink-0 rounded-md p-1.5 sm:p-2 ${tone}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-2 text-xl font-semibold sm:text-2xl">{value}</p>
    </div>
  );
}

function ReadOnlyActivities({
  activities,
  error,
}: {
  activities: Activity[];
  error: string | null;
}) {
  const locale = useLocale();
  const translate = useT();
  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-6 sm:space-y-6 sm:px-6 sm:py-8">
      <header className="space-y-1">
        <p className="text-xs font-medium text-primary sm:text-sm">
          <T text="Planificación de la granja" />
        </p>
        <h1 className="text-lg font-semibold tracking-tight sm:text-xl md:text-2xl">
          <T text="Actividades" />
        </h1>
        <p className="text-xs text-muted-foreground sm:text-sm">
          <T text="Consulta las actividades registradas para el equipo." />
        </p>
      </header>
      {error && (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {translate(error)}
        </p>
      )}
      <section className="overflow-hidden rounded-lg border bg-card">
        <div className="flex items-center gap-2 border-b p-3 sm:gap-3 sm:p-5">
          <CalendarDays className="h-5 w-5 text-primary" />
          <h2 className="font-semibold">
            <T text="Actividades disponibles" />{" "}
            <span className="ml-1 text-sm font-normal text-muted-foreground">
              {activities.length}
            </span>
          </h2>
        </div>
        {activities.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center px-5 text-center">
            <CalendarDays className="mb-3 h-8 w-8 text-muted-foreground/60" />
            <p className="text-sm font-medium">
              <T text="No hay actividades registradas" />
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              <T text="Las actividades nuevas aparecerán aquí." />
            </p>
          </div>
        ) : (
          <div className="divide-y">
            {activities.map((item) => (
              <article
                key={item.id}
                className="flex flex-col gap-3 p-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-4 sm:p-5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-medium">{item.title}</h3>
                    <span className="rounded-sm bg-muted px-2 py-1 text-xs">
                      {translate(categoryLabels[item.category])}
                    </span>
                    <span className="rounded-sm bg-primary/10 px-2 py-1 text-xs">
                      {translate(priorityLabels[item.priority])}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {item.description || translate("Sin descripción")}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    <T text="Responsable:" />{" "}
                    {item.User_Activity_responsibleIdToUser
                      ? `${item.User_Activity_responsibleIdToUser.firstName} ${item.User_Activity_responsibleIdToUser.lastName}`
                      : translate("Sin asignar")}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  {item.status === "COMPLETED" ? (
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                  ) : (
                    <Clock3 className="h-4 w-4" />
                  )}
                  {item.status === "COMPLETED"
                    ? translate("Completada")
                    : item.status === "CANCELLED"
                      ? translate("Cancelada")
                      : translate("Pendiente")}
                  {item.expirationDate && (
                    <span className="ml-2">
                      ·{" "}
                      {new Date(item.expirationDate).toLocaleDateString(locale)}
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
