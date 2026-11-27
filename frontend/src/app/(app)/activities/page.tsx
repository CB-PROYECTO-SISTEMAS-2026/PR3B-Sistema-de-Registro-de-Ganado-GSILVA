"use client";
import { useLocale } from "next-intl";
import { T, useT } from "@/i18n/LanguageProvider";

import { activityToday, deadlineMaximum } from "@/features/activities/dates";

import { PowerSyncContext } from "@powersync/react";
import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  Activity as ActivityIcon,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardPen,
  Clock3,
  EllipsisVertical,
  Loader2,
  Pencil,
  Plus,
  Search,
  Syringe,
  Trash2,
  TrendingUp,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { farmIdOf } from "@/features/auth/farm";
import type { StaffUser } from "@/features/users/api";
import { isStaffActive, loadFarmStaff } from "@/features/users/db";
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
  PREGNANCY_CHECK: "Deteccion",
  VACCINATION: "Vacunacion",
  CALVING: "Parto",
  INSEMINATION: "Inseminacion",
  PREGNANCY_LOSS: "Perdida",
};

function displayCategory(item: Activity): ActivityCategory {
  if (item.PregnancyLoss || item.category === "PREGNANCY_LOSS") {
    return "PREGNANCY_LOSS";
  }
  return item.category;
}

function matchesCategoryFilter(item: Activity, category: string) {
  if (!category) return true;
  const shown = displayCategory(item);
  if (category === "PREGNANCY_CHECK") {
    return shown === "PREGNANCY_CHECK";
  }
  return shown === category;
}
const priorityLabels: Record<ActivityPriority, string> = {
  LOW: "Baja",
  MEDIUM: "Media",
  HIGH: "Alta",
};

function mergeActivities(remote: Activity[], local: Activity[]): Activity[] {
  const byId = new Map<string, Activity>();
  for (const item of remote) byId.set(item.id, item);
  for (const item of local) {
    const current = byId.get(item.id);
    if (!current) {
      byId.set(item.id, item);
      continue;
    }
    // Local-first: SQLite gana en campos editados offline (status, título, etc.).
    // Los clínicos se toman de quien los tenga.
    byId.set(item.id, {
      ...current,
      ...item,
      Vaccination: item.Vaccination ?? current.Vaccination,
      Weighting: item.Weighting ?? current.Weighting,
      Breeding: item.Breeding ?? current.Breeding,
      Calving: item.Calving ?? current.Calving,
      PregnancyCheck: item.PregnancyCheck ?? current.PregnancyCheck,
      PregnancyLoss: item.PregnancyLoss ?? current.PregnancyLoss,
      Animal: item.Animal ?? current.Animal,
      User_Activity_responsibleIdToUser:
        item.User_Activity_responsibleIdToUser ??
        current.User_Activity_responsibleIdToUser,
    });
  }
  return [...byId.values()].sort((a, b) =>
    (b.registerDate ?? "").localeCompare(a.registerDate ?? ""),
  );
}

const ACTIVITY_PAGE_SIZE = 10;

function applyActivityFilters(
  items: Activity[],
  filters: { priority: string; category: string; mine: string; search: string },
  userId?: string,
) {
  const query = filters.search.trim().toLowerCase();
  return items.filter((item) => {
    if (filters.priority && item.priority !== filters.priority) return false;
    if (!matchesCategoryFilter(item, filters.category)) return false;
    if (filters.mine === "true" && item.responsibleId !== userId) return false;
    if (query) {
      const responsible = item.User_Activity_responsibleIdToUser
        ? `${item.User_Activity_responsibleIdToUser.firstName} ${item.User_Activity_responsibleIdToUser.lastName}`
        : "";
      const haystack = [
        item.title,
        item.description ?? "",
        item.Animal?.tag ?? "",
        responsible,
        categoryLabels[displayCategory(item)] ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

function activitiesCacheKey(farmId: string) {
  return `arreo.activities.cache.${farmId}`;
}

function readCachedActivities(farmId: string): Activity[] {
  try {
    const raw = localStorage.getItem(activitiesCacheKey(farmId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Activity[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCachedActivities(farmId: string, items: Activity[]) {
  try {
    localStorage.setItem(activitiesCacheKey(farmId), JSON.stringify(items));
  } catch {
    /* quota / private mode */
  }
}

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
    search: "",
  });
  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [editingActivityId, setEditingActivityId] = useState<string | null>(
    null,
  );
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [reproductiveOpen, setReproductiveOpen] = useState(false);
  const [completingActivity, setCompletingActivity] = useState<Activity | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Activity | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [categoryLocked, setCategoryLocked] = useState(false);
  const [correctingActivity, setCorrectingActivity] = useState<Activity | null>(
    null,
  );
  /** Edits optimistas: ganan sobre merge remoto/local hasta que SQLite/API coincidan. */
  const [activityEdits, setActivityEdits] = useState<
    Record<
      string,
      Partial<
        Pick<
          Activity,
          | "title"
          | "description"
          | "priority"
          | "category"
          | "expirationDate"
          | "responsibleId"
          | "status"
        >
      >
    >
  >({});
  const [form, setForm] = useState<ActivityPayload>({
    title: "",
    description: "",
    priority: "MEDIUM",
    category: "VACCINATION",
    expirationDate: "",
    responsibleId: "",
  });

  // Sin filtros: el filtrado es siempre local (también offline).
  const { activities: localActivities } = useActivities({
    priority: "",
    category: "",
    mine: "",
  });
  const offline =
    typeof navigator !== "undefined" && !navigator.onLine;
  const preferLocal = Boolean(db) && (offline || !useRemote);
  const activities = useMemo(
    () =>
      applyActivityFilters(
        mergeActivities(remoteActivities, localActivities).map((item) => {
          const edit = activityEdits[item.id];
          return edit ? { ...item, ...edit } : item;
        }),
        filters,
        user?.id,
      ),
    [remoteActivities, localActivities, activityEdits, filters, user?.id],
  );
  const totalPages = Math.max(1, Math.ceil(activities.length / ACTIVITY_PAGE_SIZE));
  const pageItems = useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * ACTIVITY_PAGE_SIZE;
    return activities.slice(start, start + ACTIVITY_PAGE_SIZE);
  }, [activities, page, totalPages]);

  useEffect(() => {
    setPage(1);
  }, [filters.priority, filters.category, filters.mine, filters.search]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  useEffect(() => {
    const target = window.location.hash.slice(1);
    if (!target.startsWith("activity-")) return;
    const activityId = target.slice("activity-".length);
    const index = activities.findIndex((item) => item.id === activityId);
    if (index >= 0) {
      const targetPage = Math.floor(index / ACTIVITY_PAGE_SIZE) + 1;
      if (targetPage !== page) {
        setPage(targetPage);
        return;
      }
    }
    document.getElementById(target)?.scrollIntoView({ block: "center" });
  }, [activities, page, pageItems]);

  const load = useCallback(async () => {
    const farmId = user ? farmIdOf(user) : null;

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setUseRemote(false);
      setError(null);
      if (farmId) {
        const cached = readCachedActivities(farmId);
        if (cached.length) setActivities(cached);
      }
      if (user?.role === "OWNER" && user) {
        try {
          const users = await loadFarmStaff({
            db,
            token,
            farmId: farmIdOf(user),
            offline: true,
          });
          setStaff(users.filter((item) => isStaffActive(item.status)));
        } catch {
          /* ignore */
        }
      }
      return;
    }
    if (!token) {
      setUseRemote(false);
      if (farmId) {
        const cached = readCachedActivities(farmId);
        if (cached.length) setActivities(cached);
      }
      if (user?.role === "OWNER" && user) {
        try {
          const users = await loadFarmStaff({
            db,
            farmId: farmIdOf(user),
            offline: true,
          });
          setStaff(users.filter((item) => isStaffActive(item.status)));
        } catch {
          /* ignore */
        }
      }
      return;
    }
    try {
      // Lista completa de la granja; prioridad/categoría se filtran en el cliente.
      const items = await listActivities(
        token,
        Object.fromEntries(
          Object.entries({
            ...(user?.role === "OWNER" || user?.role === "PARTNER"
              ? {}
              : { mine: "true" }),
          }).filter(([, value]) => value),
        ),
      );
      setActivities(items);
      if (farmId) writeCachedActivities(farmId, items);
      setUseRemote(true);
      setError(null);
      if (user?.role === "OWNER" && user) {
        const users = await loadFarmStaff({
          db,
          token,
          farmId: farmIdOf(user),
          offline: false,
        });
        setStaff(users.filter((item) => isStaffActive(item.status)));
      }
    } catch (err) {
      setUseRemote(false);
      if (farmId) {
        const cached = readCachedActivities(farmId);
        if (cached.length) {
          setActivities(cached);
          setError(null);
          if (user?.role === "OWNER" && user) {
            try {
              const users = await loadFarmStaff({
                db,
                token,
                farmId: farmIdOf(user),
                offline: true,
              });
              setStaff(users.filter((item) => isStaffActive(item.status)));
            } catch {
              /* ignore */
            }
          }
          return;
        }
      }
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudieron cargar las actividades",
      );
      if (user?.role === "OWNER" && user) {
        try {
          const users = await loadFarmStaff({
            db,
            token,
            farmId: farmIdOf(user),
            offline: true,
          });
          setStaff(users.filter((item) => isStaffActive(item.status)));
        } catch {
          /* ignore */
        }
      }
    }
  }, [token, user, db]);
  useEffect(() => {
    void load();
    const goOffline = () => {
      setUseRemote(false);
      setError(null);
    };
    const onChanged = () => {
      // Offline: no recargar desde red/caché vieja (pisa el edit local).
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        return;
      }
      void load();
    };
    window.addEventListener("online", load);
    window.addEventListener("offline", goOffline);
    window.addEventListener("arreo:activities-changed", onChanged);
    return () => {
      window.removeEventListener("online", load);
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("arreo:activities-changed", onChanged);
    };
  }, [load]);

  async function refreshStaff() {
    if (!user || user.role !== "OWNER") return;
    try {
      const users = await loadFarmStaff({
        db,
        token,
        farmId: farmIdOf(user),
        offline,
      });
      setStaff(
        users.filter(
          (item) => isStaffActive(item.status) && item.id !== user.id,
        ),
      );
    } catch {
      /* ignore */
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!user || !form.title.trim() || isSaving) return;
    const today = activityToday();
    if (form.expirationDate) {
      if (form.expirationDate < today) {
        setError("La fecha límite debe ser desde hoy en adelante.");
        return;
      }
      if (form.expirationDate > deadlineMaximum()) {
        setError(
          "La fecha límite debe estar entre hoy y el 31 de diciembre del año actual.",
        );
        return;
      }
    }
    setIsSaving(true);
    setError(null);
    try {
      const payload = {
        ...form,
        title: form.title.trim(),
        description: form.description || undefined,
        expirationDate: form.expirationDate || undefined,
        responsibleId:
          user.role === "OWNER"
            ? form.responsibleId || undefined
            : user.id,
      };
      // Local-first: no depender del API para crear/editar.
      if (db) {
        const now = new Date().toISOString();
        if (editingActivityId) {
          const existing = activities.find(
            (item) => item.id === editingActivityId,
          );
          const patch = {
            title: payload.title,
            description: payload.description ?? null,
            priority: payload.priority,
            category: payload.category,
            expirationDate: payload.expirationDate ?? null,
            responsibleId: payload.responsibleId ?? user.id,
          };
          // Pintar ya: el listado no espera a SQLite ni a un reload.
          setActivityEdits((current) => ({
            ...current,
            [editingActivityId]: patch,
          }));
          setActivities((current) =>
            current.map((row) =>
              row.id === editingActivityId ? { ...row, ...patch } : row,
            ),
          );
          await updateActivityRecord(
            db,
            editingActivityId,
            patch,
            existing
              ? {
                  status: existing.status,
                  userId: existing.userId || user.id,
                  registerDate: existing.registerDate ?? now,
                  animalId: existing.Animal?.id ?? null,
                  corralId: null,
                  title: existing.title,
                  description: existing.description,
                  priority: existing.priority,
                  category: existing.category,
                  expirationDate: existing.expirationDate,
                  responsibleId: existing.responsibleId,
                }
              : {
                  status: "PENDING",
                  userId: user.id,
                  registerDate: now,
                  animalId: null,
                  corralId: null,
                },
          );
          const cached = activities.map((row) =>
            row.id === editingActivityId ? { ...row, ...patch } : row,
          );
          writeCachedActivities(farmIdOf(user), cached);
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
        // Evitar load() remoto: solo avisar a listeners locales.
        window.dispatchEvent(new Event("arreo:activities-changed"));
      } else if (token && !offline) {
        if (editingActivityId) {
          await updateActivity(token, editingActivityId, payload);
        } else {
          await createActivity(token, payload);
        }
        await load();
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
      closeEditDialog();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : editingActivityId
              ? "No se pudo actualizar la actividad"
              : "No se pudo crear la actividad",
      );
    } finally {
      setIsSaving(false);
    }
  }

  function complete(item: Activity) {
    if (item.status !== "PENDING") return;
    if (hasClinicalRecord(item)) {
      void markCompleted(item);
      return;
    }
    setCompletingActivity(item);
    if (
      item.category === "CALVING" ||
      item.category === "PREGNANCY_CHECK" ||
      item.category === "PREGNANCY_LOSS"
    ) {
      setReproductiveOpen(true);
    } else {
      setRegistrationOpen(true);
    }
  }

  async function markCompleted(item: Activity) {
    const note = window.prompt(
      "Confirma que la actividad se realizó. Puedes dejar observaciones del resultado (opcional):",
      "",
    );
    if (note === null) return;
    try {
      const description = note.trim()
        ? [item.description, note.trim()].filter(Boolean).join("\n")
        : item.description;
      if (db) {
        const now = new Date().toISOString();
        await updateActivityRecord(
          db,
          item.id,
          {
            status: "COMPLETED",
            description,
          },
          {
            status: item.status,
            userId: item.userId || user?.id || "",
            registerDate: item.registerDate ?? now,
            animalId: item.Animal?.id ?? null,
            corralId: null,
            title: item.title,
            description: item.description,
            priority: item.priority,
            category: item.category,
            expirationDate: item.expirationDate,
            responsibleId: item.responsibleId,
          },
        );
        setActivities((current) => {
          const next = current.map((row) =>
            row.id === item.id
              ? { ...row, status: "COMPLETED" as const, description }
              : row,
          );
          if (user) writeCachedActivities(farmIdOf(user), next);
          return next;
        });
        window.dispatchEvent(new Event("arreo:activities-changed"));
      } else if (token && !offline) {
        await updateActivity(token, item.id, {
          status: "COMPLETED",
          completionObservation: note.trim() || undefined,
        });
        window.dispatchEvent(new Event("arreo:activities-changed"));
        await load();
      } else {
        setError("Sin conexión y sin base local. Reintenta cuando vuelva la señal.");
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo completar la tarea.",
      );
    }
  }

  function requestDelete(item: Activity) {
    if (!canManageActivity(item)) {
      setError(
        "No puedes eliminar actividades creadas o asignadas por otro usuario.",
      );
      return;
    }
    setError(null);
    setPendingDelete(item);
  }

  async function confirmDelete() {
    if (!pendingDelete || isDeleting) return;
    const item = pendingDelete;
    setIsDeleting(true);
    setError(null);
    try {
      // Local-first: borrar en SQLite (cola PowerSync) sin depender de la red.
      if (db) {
        await deleteActivityRecord(db, item.id);
        setActivities((current) => {
          const next = current.filter((row) => row.id !== item.id);
          if (user) writeCachedActivities(farmIdOf(user), next);
          return next;
        });
        window.dispatchEvent(new Event("arreo:activities-changed"));
      } else if (token && !offline) {
        await deleteActivity(token, item.id);
        await load();
      } else {
        setError("Sin conexión y sin base local. Reintenta cuando vuelva la señal.");
        return;
      }
      setPendingDelete(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "No se pudo eliminar la actividad",
      );
    } finally {
      setIsDeleting(false);
    }
  }

  function canManageActivity(item: Activity) {
    // userId = quien registró la tarea. El dueño puede gestionar todas las de la granja.
    return Boolean(
      user?.id && (user.role === "OWNER" || item.userId === user.id),
    );
  }

  function hasClinicalRecord(item: Activity) {
    return Boolean(
      item.Vaccination ||
        item.Weighting ||
        item.Breeding ||
        item.Calving ||
        item.PregnancyCheck ||
        item.PregnancyLoss,
    );
  }

  function edit(item: Activity) {
    if (!canManageActivity(item)) {
      setError("No puedes editar actividades creadas o asignadas por otro usuario.");
      return;
    }
    // Solo datos comunes (título, descripción, prioridad, fecha, responsable).
    setEditingActivityId(item.id);
    // En edición la categoría no se cambia (sobre todo con registro clínico).
    setCategoryLocked(true);
    const today = activityToday();
    const storedDeadline = item.expirationDate?.slice(0, 10) ?? "";
    setForm({
      title: item.title,
      description: item.description ?? "",
      priority: item.priority,
      category: item.category,
      // Si estaba vencida, partir desde hoy (el calendario desactiva días pasados).
      expirationDate:
        storedDeadline && storedDeadline < today ? today : storedDeadline,
      responsibleId: item.responsibleId ?? "",
    });
    setShowForm(true);
    setError(null);
    void refreshStaff();
  }

  function correctClinical(item: Activity) {
    if (!canManageActivity(item)) {
      setError(
        "No puedes corregir registros clínicos de actividades creadas por otro usuario.",
      );
      return;
    }
    if (item.status !== "COMPLETED" || !hasClinicalRecord(item)) {
      setError(
        "Solo puedes corregir el registro clínico de actividades ya completadas.",
      );
      return;
    }
    setError(null);
    setCorrectingActivity(item);
  }

  function closeEditDialog() {
    setShowForm(false);
    setEditingActivityId(null);
    setCategoryLocked(false);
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
        item.category === "INSEMINATION" ||
        item.category === "PREGNANCY_LOSS" ||
        item.category === "CALVING") &&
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
          completingActivity.category !== "PREGNANCY_CHECK" &&
          completingActivity.category !== "PREGNANCY_LOSS"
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
            completingActivity.category === "PREGNANCY_CHECK" ||
            completingActivity.category === "PREGNANCY_LOSS")
            ? completingActivity
            : null
        }
      />
      <EditSpecializedActivityDialog
        activity={correctingActivity}
        onOpenChange={(open) => {
          if (!open) setCorrectingActivity(null);
        }}
        onSuccess={load}
      />
      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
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
      <Dialog
        open={showForm}
        onOpenChange={(open) => {
          if (isSaving) return;
          if (!open) closeEditDialog();
          else setShowForm(true);
        }}
      >
        <DialogPopup className="flex max-h-[min(90vh,44rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="shrink-0 border-b px-6 py-5 pr-14">
            <DialogTitle>
              <T text="Editar actividad" />
            </DialogTitle>
            <DialogDescription>
              {user?.role === "OWNER" ? (
                <T text="Solo se modifican los datos comunes: título, descripción, prioridad, fecha límite y responsable." />
              ) : (
                <T text="Solo se modifican los datos comunes: título, descripción, prioridad y fecha límite." />
              )}
            </DialogDescription>
          </DialogHeader>
          <form
            noValidate
            onSubmit={submit}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="grid gap-4 overflow-y-auto px-6 py-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label htmlFor="activity-title" className="text-sm font-medium">
                  <T text="Título *" />
                </label>
                <Input
                  id="activity-title"
                  required
                  disabled={isSaving}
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
                  disabled={isSaving}
                  placeholder={translate(
                    "Explica el trabajo que se debe realizar y las indicaciones para el responsable.",
                  )}
                  className="mt-1 min-h-20 w-full rounded-lg border bg-transparent p-2 text-sm disabled:opacity-50"
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                />
              </div>
              <label className="text-sm font-medium">
                <T text="Prioridad" />
                <select
                  disabled={isSaving}
                  className="mt-1 block h-9 w-full rounded-lg border bg-background px-2 disabled:opacity-50"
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
                  disabled={isSaving || categoryLocked}
                  className="mt-1 block h-9 w-full rounded-lg border bg-background px-2 disabled:opacity-50"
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
                {categoryLocked && (
                  <span className="mt-1 block text-xs font-normal text-muted-foreground">
                    <T text="La categoría no se puede cambiar porque ya hay un registro clínico asociado." />
                  </span>
                )}
              </label>
              <label
                className={`text-sm font-medium ${user?.role === "OWNER" ? "" : "md:col-span-2"}`}
              >
                <T text="Fecha límite" />
                <Input
                  type="date"
                  disabled={isSaving}
                  aria-describedby="activity-deadline-help"
                  min={activityToday()}
                  max={deadlineMaximum()}
                  value={form.expirationDate}
                  onChange={(e) => {
                    const next = e.target.value;
                    const today = activityToday();
                    if (next && next < today) {
                      setError(
                        "La nueva fecha límite debe ser desde hoy en adelante.",
                      );
                      return;
                    }
                    setError(null);
                    setForm({ ...form, expirationDate: next });
                  }}
                />
                <span
                  id="activity-deadline-help"
                  className="mt-1 block text-xs font-normal text-muted-foreground"
                >
                  <T text="Selecciona una fecha entre hoy y el 31 de diciembre del año actual." />
                </span>
              </label>
              {user?.role === "OWNER" && (
                <label className="text-sm font-medium">
                  <T text="Responsable" />
                  <select
                    disabled={isSaving}
                    className="mt-1 block h-9 w-full rounded-lg border bg-background px-2 disabled:opacity-50"
                    value={form.responsibleId}
                    onChange={(e) =>
                      setForm({ ...form, responsibleId: e.target.value })
                    }
                  >
                    <option value="">
                      <T text="Sin asignar" />
                    </option>
                    {user && (
                      <option value={user.id}>
                        {user.firstName} {user.lastName}
                      </option>
                    )}
                    {staff
                      .filter((person) => person.id !== user?.id)
                      .map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.firstName} {person.lastName}
                      </option>
                    ))}
                  </select>
                  <span className="mt-1 block text-xs font-normal text-muted-foreground">
                    <T text="Persona encargada de realizar la actividad. Puedes dejarla sin asignar." />
                  </span>
                </label>
              )}
            </div>
            {error && showForm && (
              <p
                role="alert"
                className="mx-6 mb-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {translate(error)}
              </p>
            )}
            <DialogFooter className="mt-0 shrink-0 border-t px-6 py-4">
              <Button
                type="button"
                variant="outline"
                className="w-full sm:w-auto"
                disabled={isSaving}
                onClick={closeEditDialog}
              >
                <T text="Cancelar" />
              </Button>
              <Button
                type="submit"
                className="w-full sm:w-auto"
                disabled={isSaving || !form.title.trim()}
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {translate("Guardando cambios...")}
                  </>
                ) : editingActivityId ? (
                  translate("Guardar cambios")
                ) : (
                  translate("Crear actividad")
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogPopup>
      </Dialog>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={filters.search}
          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
          placeholder={translate("Buscar actividades...")}
          className="h-10 truncate pl-9"
          aria-label={translate("Buscar por título, descripción, arete o responsable")}
        />
      </div>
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
            pageItems.map((item) => (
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
                          {translate(categoryLabels[displayCategory(item)])}
                        </span>
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] sm:text-xs">
                          {translate(priorityLabels[item.priority])}
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0 md:hidden">
                      <ActivityActionsMenu
                        item={item}
                        canManage={canManageActivity(item)}
                        canCorrect={
                          canManageActivity(item) &&
                          item.status === "COMPLETED" &&
                          hasClinicalRecord(item)
                        }
                        onEdit={edit}
                        onCorrect={correctClinical}
                        onComplete={complete}
                        onDelete={requestDelete}
                      />
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                    {item.description || translate("Sin descripción")}{" "}
                    {item.expirationDate &&
                      `· ${translate("Límite:")} ${new Date(item.expirationDate).toLocaleDateString(locale)}`}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">
                    <T text="Responsable:" />{" "}
                    {item.User_Activity_responsibleIdToUser
                      ? `${item.User_Activity_responsibleIdToUser.firstName} ${item.User_Activity_responsibleIdToUser.lastName}`
                      : translate("Sin asignar")}
                    {item.Animal &&
                      ` · ${translate("Animal:")} ${item.Animal.tag}`}
                  </p>
                  {item.Vaccination?.VaccinationDetail.map((detail) => (
                    <p
                      key={detail.Vaccine.name}
                      className="mt-1 text-[11px] text-muted-foreground sm:text-xs"
                    >
                      <T text="Vacuna:" /> {detail.Vaccine.name}
                      {detail.doseAmount
                        ? ` · ${translate("Dosis aplicada")}: ${detail.doseAmount}`
                        : ""}
                    </p>
                  ))}
                  {item.Weighting?.details.map((detail) => (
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
                      {item.Breeding.type === "NATURAL_MATING"
                        ? translate("Monta natural")
                        : translate("Inseminación artificial")}
                      {" · "}
                      <T text="Toro:" />{" "}
                      {item.Breeding.Father?.tag ?? translate("No disponible")}
                      {" · "}
                      <T text="Vaca:" /> {item.Breeding.Mother.tag}
                      {item.Breeding.dueDate
                        ? ` · ${translate("Fecha probable de parto:")} ${new Date(item.Breeding.dueDate).toLocaleDateString(locale)}`
                        : ""}
                    </p>
                  )}
                  {(item.Vaccination?.observation ||
                    item.Weighting?.observation ||
                    item.Calving?.observation ||
                    item.PregnancyCheck?.observation ||
                    item.PregnancyLoss?.observation) && (
                    <p className="mt-2 whitespace-pre-wrap text-xs text-muted-foreground sm:text-sm">
                      Observaciones:{" "}
                      {item.Vaccination?.observation ||
                        item.Weighting?.observation ||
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
                    canManage={canManageActivity(item)}
                    canCorrect={
                      canManageActivity(item) &&
                      item.status === "COMPLETED" &&
                      hasClinicalRecord(item)
                    }
                    onEdit={edit}
                    onCorrect={correctClinical}
                    onComplete={complete}
                    onDelete={requestDelete}
                  />
                </div>
              </div>
            ))
          )}
        </div>
        {activities.length > ACTIVITY_PAGE_SIZE && (
          <div className="flex flex-col gap-3 border-t p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
            <p className="text-center text-xs text-muted-foreground sm:text-left sm:text-sm">
              <T text="Mostrando" />{" "}
              {(Math.min(page, totalPages) - 1) * ACTIVITY_PAGE_SIZE + 1}
              {"–"}
              {Math.min(Math.min(page, totalPages) * ACTIVITY_PAGE_SIZE, activities.length)}{" "}
              <T text="de" /> {activities.length}
            </p>
            <div className="grid grid-cols-3 items-center gap-2 sm:flex sm:justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                <ChevronLeft className="size-4" />
                <span className="hidden sm:inline">
                  <T text="Anterior" />
                </span>
              </Button>
              <p className="text-center text-xs font-medium sm:min-w-24 sm:text-sm">
                {Math.min(page, totalPages)} / {totalPages}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 justify-self-end"
                disabled={page >= totalPages}
                onClick={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
                }
              >
                <span className="hidden sm:inline">
                  <T text="Siguiente" />
                </span>
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setPendingDelete(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive dark:bg-destructive/20 dark:text-destructive">
              <Trash2 />
            </AlertDialogMedia>
            <AlertDialogTitle>
              <T text="¿Eliminar actividad?" />
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete ? (
                <>
                  <T text="Se eliminará permanentemente" />{" "}
                  <strong>“{pendingDelete.title}”</strong>
                  <T text=". Esta acción no se puede deshacer." />
                  {(pendingDelete.category === "CALVING" ||
                    pendingDelete.Calving) && (
                    <>
                      {" "}
                      <T text="También se eliminarán los animales nacidos asociados a este parto." />
                    </>
                  )}
                </>
              ) : (
                <T text="Esta acción no se puede deshacer." />
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel variant="outline" disabled={isDeleting}>
              <T text="Cancelar" />
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={(event) => {
                event.preventDefault();
                void confirmDelete();
              }}
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {translate("Eliminando...")}
                </>
              ) : (
                translate("Eliminar")
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ActivityActionsMenu({
  item,
  canManage,
  canCorrect,
  onEdit,
  onCorrect,
  onComplete,
  onDelete,
}: {
  item: Activity;
  canManage: boolean;
  canCorrect: boolean;
  onEdit: (activity: Activity) => void;
  onCorrect: (activity: Activity) => void;
  onComplete: (activity: Activity) => void;
  onDelete: (activity: Activity) => void;
}) {
  const translate = useT();
  const hasActions =
    canManage || canCorrect || item.status === "PENDING";

  if (!hasActions) return null;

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
        {canManage && (
          <DropdownMenuItem onClick={() => onEdit(item)}>
            <Pencil />
            <T text="Editar actividad" />
          </DropdownMenuItem>
        )}
        {canCorrect && (
          <DropdownMenuItem onClick={() => onCorrect(item)}>
            <ClipboardPen />
            <T text="Corregir registro" />
          </DropdownMenuItem>
        )}
        {item.status === "PENDING" && (
          <DropdownMenuItem onClick={() => onComplete(item)}>
            <Check />
            <T text="Completar actividad" />
          </DropdownMenuItem>
        )}
        {canManage && (
          <DropdownMenuItem
            variant="destructive"
            onClick={() => onDelete(item)}
          >
            <Trash2 />
            <T text="Eliminar" />
          </DropdownMenuItem>
        )}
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
                      {translate(categoryLabels[displayCategory(item)])}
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
