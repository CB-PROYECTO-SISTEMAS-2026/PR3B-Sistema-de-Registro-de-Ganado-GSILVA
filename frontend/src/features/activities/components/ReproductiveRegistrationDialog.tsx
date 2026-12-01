"use client";
import { useLocale } from "next-intl";
import { T, useT } from "@/i18n/LanguageProvider";

import { activityToday, deadlineMaximum, recordDateError } from "../dates";
import { isAssigningToOther } from "../assign";
import {
  ActivityFields,
  activityFieldsPayload,
  emptyActivityFields,
} from "./ActivityFields";
import { ActivityStepper, type ActivityWizardStep } from "./ActivityStepper";
import { PreviewActivityStep } from "./steps/PreviewActivityStep";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { PowerSyncContext } from "@powersync/react";
import {
  ArrowLeft,
  Baby,
  Dna,
  Pencil,
  Plus,
  Stethoscope,
  TriangleAlert,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { farmIdOf } from "@/features/auth/farm";
import { ApiError } from "@/lib/api/client";
import { listCorralsRequest } from "@/features/corrals/api";
import type { Corral } from "@/features/corrals/types";
import { createActivity, type Activity, type ActivityCategory } from "../api";
import {
  createCalvingRequest,
  createPregnancyCheckRequest,
  createPregnancyLossRequest,
  listBreedingsRequest,
  type BreedingRecord,
  type CalfInput,
} from "../records-api";
import {
  saveCalvingOffline,
  savePendingActivityOffline,
  savePregnancyCheckOffline,
  savePregnancyLossOffline,
} from "../offline";
import type { CommonPowerSyncDatabase } from "@powersync/web";

async function listBreedingsLocal(
  db: CommonPowerSyncDatabase,
): Promise<BreedingRecord[]> {
  const rows = await db.getAll<{
    id: string;
    type: string | null;
    date: string | null;
    dueDate: string | null;
    pregnancyState: string | null;
    motherId: string | null;
    motherTag: string | null;
    motherName: string | null;
    fatherId: string | null;
    fatherTag: string | null;
    fatherName: string | null;
  }>(
    `SELECT
       b.id,
       b.type,
       b.date,
       b.dueDate,
       b.pregnancyState,
       b.motherId,
       m.tag AS motherTag,
       m.name AS motherName,
       b.fatherId,
       f.tag AS fatherTag,
       f.name AS fatherName
     FROM Breeding b
     LEFT JOIN Animal m ON m.id = b.motherId
     LEFT JOIN Animal f ON f.id = b.fatherId
     ORDER BY b.date DESC`,
  );
  return rows
    .filter((row) => row.motherId)
    .map((row) => ({
      id: row.id,
      type:
        row.type === "NATURAL_MATING"
          ? "NATURAL_MATING"
          : "ARTIFICIAL_INSEMINATION",
      date: (row.date ?? "").slice(0, 10),
      dueDate: row.dueDate ? row.dueDate.slice(0, 10) : null,
      pregnancyState: (row.pregnancyState as BreedingRecord["pregnancyState"]) ||
        "SERVICE_RECORDED",
      Mother: {
        id: row.motherId!,
        tag: row.motherTag ?? "—",
        name: row.motherName,
      },
      Father: row.fatherId
        ? {
            id: row.fatherId,
            tag: row.fatherTag ?? "—",
            name: row.fatherName,
          }
        : null,
    }));
}

async function listCorralsLocal(
  db: CommonPowerSyncDatabase,
): Promise<Corral[]> {
  const rows = await db.getAll<{
    id: string;
    name: string;
    size: number | null;
    capacity: number | null;
    status: string | null;
    registerDate: string | null;
    lastUpdate: string | null;
    userId: string | null;
  }>(
    `SELECT id, name, size, capacity, status, registerDate, lastUpdate, userId
     FROM Corral
     WHERE status IS NULL OR status = 'ACTIVE'
     ORDER BY name COLLATE NOCASE`,
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    size: Number(row.size ?? 0),
    capacity: Number(row.capacity ?? 0),
    status: row.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
    registerDate: row.registerDate ?? "",
    lastUpdate: row.lastUpdate ?? row.registerDate ?? "",
    userId: row.userId ?? undefined,
    animalesActuales: 0,
    males: 0,
    females: 0,
    capacidadDisponible: Number(row.capacity ?? 0),
    ocupacionPorcentaje: 0,
  }));
}

interface ReproductiveRegistrationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void | Promise<void>;
  onOpenInsemination: () => void;
  pendingActivity?: Activity | null;
}

type RecordType = "calving" | "check" | "loss";

const lossLabels = {
  ABORTION: "Aborto",
  EMBRYONIC_LOSS: "Pérdida embrionaria",
  STILLBIRTH: "Mortinato",
  OTHER: "Otro",
} as const;

function categoryForRecordType(type: RecordType): ActivityCategory {
  if (type === "calving") return "CALVING";
  if (type === "loss") return "PREGNANCY_LOSS";
  return "PREGNANCY_CHECK";
}

export function ReproductiveRegistrationDialog({
  open,
  onOpenChange,
  onSuccess,
  onOpenInsemination,
  pendingActivity = null,
}: ReproductiveRegistrationDialogProps) {
  const locale = useLocale();
  const translate = useT();
  const { token, user } = useAuth();
  const db = useContext(PowerSyncContext);
  const offline = typeof navigator !== "undefined" && !navigator.onLine;
  const [activityFields, setActivityFields] = useState({
    ...emptyActivityFields,
  });
  const [recordType, setRecordType] = useState<RecordType | null>(null);
  const [wizardStep, setWizardStep] = useState<ActivityWizardStep>("common");
  const assignOnly =
    !pendingActivity && isAssigningToOther(user?.id, activityFields);
  const completingId = pendingActivity?.id;
  const [breedings, setBreedings] = useState<BreedingRecord[]>([]);
  const [corrals, setCorrals] = useState<Corral[]>([]);
  const [breedingId, setBreedingId] = useState("");
  const [corralId, setCorralId] = useState("");
  const [date, setDate] = useState(() => activityToday());
  const [observation, setObservation] = useState("");
  const [method, setMethod] = useState<"RECTAL" | "ULTRASOUND">("RECTAL");
  const [diagnosis, setDiagnosis] = useState<"PREGNANT" | "NOT_PREGNANT">(
    "PREGNANT",
  );
  const [lossType, setLossType] = useState<keyof typeof lossLabels>("ABORTION");
  const [probableCause, setProbableCause] = useState("");
  const emptyCalfDraft = (): CalfInput => ({
    tag: "",
    gender: "MALE",
    name: "",
  });
  const [calfDraft, setCalfDraft] = useState<CalfInput>(emptyCalfDraft);
  const [calves, setCalves] = useState<CalfInput[]>([]);
  const [editingCalfIndex, setEditingCalfIndex] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmArmed, setConfirmArmed] = useState(false);

  useEffect(() => {
    if (!open || !pendingActivity) return;
    setActivityFields({
      title: pendingActivity.title,
      description: pendingActivity.description ?? "",
      priority: pendingActivity.priority,
      expirationDate: pendingActivity.expirationDate?.slice(0, 10) ?? "",
      responsibleId: pendingActivity.responsibleId ?? "",
    });
    if (pendingActivity.category === "CALVING") {
      setRecordType("calving");
      setWizardStep("specific");
    } else if (pendingActivity.category === "PREGNANCY_LOSS") {
      setRecordType("loss");
      setWizardStep("specific");
    } else if (pendingActivity.category === "PREGNANCY_CHECK") {
      setRecordType("check");
      setWizardStep("specific");
    } else {
      setRecordType(null);
      setWizardStep("common");
    }
  }, [open, pendingActivity]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    async function loadOptions() {
      setIsLoading(true);
      setError(null);
      try {
        let breedingList: BreedingRecord[] = [];
        let corralList: Corral[] = [];

        // Local-first: SQLite funciona online y offline.
        if (db) {
          [breedingList, corralList] = await Promise.all([
            listBreedingsLocal(db),
            listCorralsLocal(db),
          ]);
        }

        if (
          token &&
          !offline &&
          (breedingList.length === 0 || corralList.length === 0)
        ) {
          const [apiBreedings, apiCorrals] = await Promise.all([
            breedingList.length === 0
              ? listBreedingsRequest(token)
              : Promise.resolve(breedingList),
            corralList.length === 0
              ? listCorralsRequest(token).then((response) => response.items)
              : Promise.resolve(corralList),
          ]);
          breedingList = apiBreedings;
          corralList = apiCorrals;
        }

        if (!db && !token) {
          throw new Error(
            "No hay sesión ni base local para cargar servicios reproductivos.",
          );
        }

        if (!cancelled) {
          setBreedings(breedingList);
          setCorrals(corralList);
          if (
            breedingList.length === 0 &&
            (offline || !token) &&
            db
          ) {
            // Sin error rojo: el mensaje del grid ya indica registrar inseminación.
            setError(null);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : err instanceof Error
                ? err.message
                : "No se pudieron cargar los servicios reproductivos.",
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void loadOptions();
    return () => {
      cancelled = true;
    };
  }, [open, token, offline, db]);

  const selectedBreeding = breedings.find(
    (breeding) => breeding.id === breedingId,
  );
  const dateMinimum = selectedBreeding?.date.slice(0, 10) ?? "1900-01-01";
  const availableBreedings = useMemo(() => {
    if (recordType === "calving" || recordType === "loss") {
      return breedings.filter(
        (breeding) => breeding.pregnancyState === "PREGNANT",
      );
    }
    return breedings.filter(
      (breeding) =>
        breeding.pregnancyState === "SERVICE_RECORDED" ||
        breeding.pregnancyState === "PREGNANT" ||
        breeding.pregnancyState === "NOT_PREGNANT",
    );
  }, [breedings, recordType]);

  function close(nextOpen: boolean) {
    if (!nextOpen) {
      setActivityFields({ ...emptyActivityFields });
      setRecordType(null);
      setWizardStep("common");
      setConfirmArmed(false);
      setBreedingId("");
      setCorralId("");
      setObservation("");
      setProbableCause("");
      setDate(activityToday());
      setCalfDraft(emptyCalfDraft());
      setCalves([]);
      setEditingCalfIndex(null);
      setError(null);
    }
    onOpenChange(nextOpen);
  }

  function commitCalfDraft() {
    const tag = calfDraft.tag.trim();
    if (!tag) {
      setError("Ingresa la identificación del ternero antes de agregarlo.");
      return;
    }
    const duplicate = calves.some(
      (calf, index) =>
        calf.tag.trim().toLocaleUpperCase() === tag.toLocaleUpperCase() &&
        index !== editingCalfIndex,
    );
    if (duplicate) {
      setError("Ya agregaste un ternero con esa identificación.");
      return;
    }
    const nextCalf: CalfInput = {
      tag,
      name: calfDraft.name?.trim() || "",
      gender: calfDraft.gender,
    };
    setCalves((current) =>
      editingCalfIndex == null
        ? [...current, nextCalf]
        : current.map((item, index) =>
            index === editingCalfIndex ? nextCalf : item,
          ),
    );
    setCalfDraft(emptyCalfDraft());
    setEditingCalfIndex(null);
    setError(null);
  }

  function editCalf(index: number) {
    const calf = calves[index];
    if (!calf) return;
    setCalfDraft({
      tag: calf.tag,
      name: calf.name ?? "",
      gender: calf.gender,
    });
    setEditingCalfIndex(index);
    setError(null);
  }

  function removeCalf(index: number) {
    setCalves((current) => current.filter((_, itemIndex) => itemIndex !== index));
    if (editingCalfIndex == null) return;
    if (editingCalfIndex === index) {
      setCalfDraft(emptyCalfDraft());
      setEditingCalfIndex(null);
      return;
    }
    if (editingCalfIndex > index) {
      setEditingCalfIndex(editingCalfIndex - 1);
    }
  }

  function armConfirm() {
    setConfirmArmed(false);
    window.setTimeout(() => setConfirmArmed(true), 400);
  }

  function pickRecordType(next: RecordType) {
    setRecordType(next);
    setWizardStep(pendingActivity ? "specific" : "common");
    setBreedingId("");
    setError(null);
  }

  function goWizardBack() {
    setError(null);
    setConfirmArmed(false);
    if (wizardStep === "preview") {
      setWizardStep(assignOnly ? "common" : "specific");
      return;
    }
    if (wizardStep === "specific") {
      if (pendingActivity?.category === "CALVING") {
        close(false);
        return;
      }
      setWizardStep("common");
      return;
    }
    if (pendingActivity) {
      close(false);
      return;
    }
    setRecordType(null);
    setWizardStep("common");
  }

  function goWizardNext() {
    if (wizardStep === "common") {
      if (!activityFields.title.trim()) {
        setError("El título es obligatorio.");
        return;
      }
      setError(null);
      if (assignOnly) {
        setWizardStep("preview");
        armConfirm();
      } else {
        setConfirmArmed(false);
        setWizardStep("specific");
      }
      return;
    }
    if (wizardStep === "specific") {
      if (!breedingId) {
        setError("Selecciona el servicio reproductivo asociado.");
        return;
      }
      if (recordType === "calving") {
        if (calfDraft.tag.trim()) {
          setError(
            'Pulsa "Agregar ternero" para guardar el ternero en edición antes de continuar.',
          );
          return;
        }
        if (!calves.length) {
          setError("Agrega al menos un ternero al registro.");
          return;
        }
        if (calves.some((c) => !c.tag.trim())) {
          setError("Cada ternero debe tener una identificación.");
          return;
        }
      }
      setError(null);
      setWizardStep("preview");
      armConfirm();
    }
  }

  async function submitAssignment() {
    if (!recordType || submittingRef.current) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    setError(null);
    try {
      const category = categoryForRecordType(recordType);
      const farmId = user ? farmIdOf(user) : undefined;
      const fields = {
        ...activityFields,
        responsibleId:
          (user?.role === "OWNER"
            ? activityFields.responsibleId?.trim()
            : undefined) ||
          user?.id ||
          "",
      };
      if (db && farmId) {
        await savePendingActivityOffline(db, farmId, category, fields);
      } else if (token && !offline) {
        await createActivity(token, {
          ...activityFieldsPayload(fields),
          category,
        });
      } else {
        throw new Error("No hay sesión ni base local para guardar offline.");
      }
      window.dispatchEvent(new Event("arreo:activities-changed"));
      await onSuccess();
      close(false);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "No se pudo asignar la actividad.",
      );
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  function blockImplicitSubmit(event: React.FormEvent) {
    event.preventDefault();
  }

  async function confirmRecord() {
    if (!confirmArmed) return;
    if (assignOnly) {
      await submitAssignment();
      return;
    }
    const dateError = recordDateError(date, dateMinimum);
    if (dateError) {
      setError(dateError);
      return;
    }
    if (!recordType) return;
    if (!breedingId) {
      setError("Selecciona el servicio reproductivo asociado.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const farmId = user ? farmIdOf(user) : undefined;
      const motherId = selectedBreeding?.Mother.id;
      const activityPayload = {
        ...activityFieldsPayload(activityFields),
        ...(completingId ? { id: completingId } : {}),
      };
      const useLocal = Boolean(db && farmId && motherId);

      if (recordType === "calving") {
        const normalizedCalves = calves.map((calf) => ({
          ...calf,
          tag: calf.tag.trim(),
          name: calf.name?.trim() || undefined,
        }));
        if (normalizedCalves.some((calf) => !calf.tag)) {
          throw new Error("Cada ternero debe tener una identificación.");
        }
        if (useLocal && db && farmId && motherId) {
          await saveCalvingOffline(db, farmId, activityFields, {
            breedingId,
            motherId,
            date,
            corralId: corralId || undefined,
            observation: observation || undefined,
            calves: normalizedCalves,
            existingActivityId: completingId,
          });
        } else if (token && !offline) {
          await createCalvingRequest(token, {
            ...activityPayload,
            breedingId,
            date,
            corralId: corralId || undefined,
            observation: observation || undefined,
            calves: normalizedCalves,
          });
        } else {
          throw new Error("No hay sesión ni base local para guardar offline.");
        }
      } else if (recordType === "check") {
        if (useLocal && db && farmId && motherId) {
          await savePregnancyCheckOffline(db, farmId, activityFields, {
            breedingId,
            motherId,
            date,
            method,
            diagnosis,
            observation: observation || undefined,
            existingActivityId: completingId,
          });
        } else if (token && !offline) {
          await createPregnancyCheckRequest(token, {
            ...activityPayload,
            breedingId,
            date,
            method,
            diagnosis,
            observation: observation || undefined,
          });
        } else {
          throw new Error("No hay sesión ni base local para guardar offline.");
        }
      } else {
        if (useLocal && db && farmId && motherId) {
          await savePregnancyLossOffline(db, farmId, activityFields, {
            breedingId,
            motherId,
            date,
            type: lossType,
            probableCause: probableCause || undefined,
            observation: observation || undefined,
            existingActivityId: completingId,
          });
        } else if (token && !offline) {
          await createPregnancyLossRequest(token, {
            ...activityPayload,
            breedingId,
            date,
            type: lossType,
            probableCause: probableCause || undefined,
            observation: observation || undefined,
          });
        } else {
          throw new Error("No hay sesión ni base local para guardar offline.");
        }
      }
      window.dispatchEvent(new Event("arreo:activities-changed"));
      try {
        await onSuccess();
      } catch {
        /* el listado puede fallar sin red */
      }
      close(false);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "No se pudo guardar el registro reproductivo.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const title =
    recordType === "calving"
      ? "Registro de Partos"
      : recordType === "check"
        ? "Detección de Preñez"
        : "Pérdida de Preñez";
  const Icon =
    recordType === "calving"
      ? Baby
      : recordType === "check"
        ? Stethoscope
        : TriangleAlert;

  const specificSummary = (
    <ul className="list-disc space-y-1 pl-4">
      <li>
        <T text="Servicio:" />{" "}
        {selectedBreeding
          ? `${selectedBreeding.Mother.tag}${selectedBreeding.Father ? ` · Toro ${selectedBreeding.Father.tag}` : ""}`
          : "—"}
      </li>
      <li>
        <T text="Fecha:" /> {date}
      </li>
      {recordType === "calving" && (
        <li>
          <T text="Terneros:" /> {calves.length}
        </li>
      )}
      {recordType === "check" && (
        <li>
          {method === "RECTAL"
            ? translate("Tacto rectal")
            : translate("Ecografía")}{" "}
          ·{" "}
          {diagnosis === "PREGNANT" ? translate("Preñada") : translate("Vacía")}
        </li>
      )}
      {recordType === "loss" && (
        <li>
          <T text="Tipo:" /> {translate(lossLabels[lossType])}
        </li>
      )}
    </ul>
  );

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogPopup className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <div className="pr-8">
          <div className="flex items-start gap-3">
            {recordType && (
              <button
                type="button"
                onClick={goWizardBack}
                aria-label={translate("Volver")}
                className="mt-0.5 rounded-md p-1 text-muted-foreground hover:bg-muted"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <span className="rounded-md bg-primary/10 p-2 text-primary">
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitle>
                {pendingActivity
                  ? `Completar: ${pendingActivity.title}`
                  : recordType
                    ? title
                    : "Actividades Reproductivas"}
              </DialogTitle>
              <DialogDescription>
                {!recordType
                  ? pendingActivity
                    ? translate(
                        "Elegí si completás un tacto o una pérdida de preñez.",
                      )
                    : translate("Selecciona el tipo de registro reproductivo.")
                  : wizardStep === "common"
                    ? assignOnly
                      ? "Paso 1: datos de la tarea a asignar."
                      : translate(
                          "Paso 1: título, prioridad, responsable y fecha de expiración.",
                        )
                    : wizardStep === "specific"
                      ? translate("Paso 2: datos específicos del registro.")
                      : assignOnly
                        ? translate(
                            "Confirmá la asignación. El responsable completará el registro después.",
                          )
                        : translate("Paso 3: revisá y confirmá el registro.")}
              </DialogDescription>
            </div>
          </div>
          {recordType && (
            <ActivityStepper
              current={wizardStep}
              assignOnly={assignOnly}
              className="mt-4"
            />
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {translate(error)}
          </p>
        )}
        {isLoading && (
          <p className="mt-4 text-sm text-muted-foreground">
            <T text="Cargando servicios reproductivos..." />
          </p>
        )}

        {!recordType ? (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {!pendingActivity && (
              <>
                <RecordCard
                  icon={Dna}
                  title={translate("Inseminación Artificial")}
                  description={translate(
                    "Registra el servicio y las hembras inseminadas",
                  )}
                  disabled={false}
                  onClick={onOpenInsemination}
                />
                <RecordCard
                  icon={Baby}
                  title={translate("Registro de Partos")}
                  description={translate(
                    "Registra el parto y los terneros nacidos",
                  )}
                  disabled={
                    !breedings.some((b) => b.pregnancyState === "PREGNANT")
                  }
                  onClick={() => pickRecordType("calving")}
                />
              </>
            )}
            <RecordCard
              icon={Stethoscope}
              title={translate("Detección de Preñez")}
              description={translate("Registra tacto rectal o ecografía")}
              disabled={!breedings.length}
              onClick={() => pickRecordType("check")}
            />
            <RecordCard
              icon={TriangleAlert}
              title={translate("Pérdida de Preñez")}
              description={translate("Registra aborto o pérdida gestacional")}
              disabled={!breedings.some((b) => b.pregnancyState === "PREGNANT")}
              onClick={() => pickRecordType("loss")}
            />
            {breedings.length === 0 && !isLoading && (
              <p className="text-sm text-muted-foreground sm:col-span-2">
                <T text="Registra primero una inseminación para habilitar los controles reproductivos." />
              </p>
            )}
          </div>
        ) : (
          <form onSubmit={blockImplicitSubmit} className="mt-5 space-y-4">
            {wizardStep === "common" && (
              <ActivityFields
                value={activityFields}
                onChange={setActivityFields}
              />
            )}

            {wizardStep === "preview" && (
              <PreviewActivityStep
                typeLabel={title}
                fields={activityFields}
                offline={offline}
                assignOnly={assignOnly}
                specificSummary={specificSummary}
              />
            )}

            {wizardStep === "specific" && (
              <>
                <h3 className="text-sm font-semibold">
                  <T text="Datos específicos del registro" />
                </h3>
                <label className="block text-sm font-medium">
                  <T text="Servicio / madre" />
                  <span className="text-destructive">*</span>
                  <select
                    required
                    value={breedingId}
                    onChange={(event) => setBreedingId(event.target.value)}
                    className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                  >
                    <option value="">
                      <T text="Seleccionar animal y servicio" />
                    </option>
                    {availableBreedings.map((breeding) => (
                      <option key={breeding.id} value={breeding.id}>
                        {breeding.Mother.tag}
                        {breeding.Mother.name
                          ? ` · ${breeding.Mother.name}`
                          : ""}
                        {breeding.Father
                          ? ` · Toro ${breeding.Father.tag}`
                          : ""}{" "}
                        · {new Date(breeding.date).toLocaleDateString(locale)}
                      </option>
                    ))}
                  </select>
                </label>
                {selectedBreeding && (
                  <p className="rounded-md bg-muted/40 p-3 text-sm text-muted-foreground">
                    <T text="Madre:" /> {selectedBreeding.Mother.tag}
                    {selectedBreeding.Father
                      ? ` · ${translate("Padre:")} ${selectedBreeding.Father.tag}`
                      : ""}
                  </p>
                )}
                <label className="block text-sm font-medium">
                  <T
                    text={
                      recordType === "calving"
                        ? "Fecha de parto"
                        : recordType === "check"
                          ? "Fecha de detección"
                          : "Fecha de pérdida"
                    }
                  />
                  <span className="text-destructive">*</span>
                  <input
                    required
                    type="date"
                    min={dateMinimum}
                    max={deadlineMaximum()}
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                    className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                  />
                </label>

                {recordType === "calving" && (
                  <>
                    <div className="space-y-3">
                      <h3 className="text-sm font-semibold">
                        <T text="Terneros nacidos" />
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        <T text="Completa los datos y pulsa Agregar ternero. Luego puedes editar o quitar los ya agregados." />
                      </p>
                      <div className="grid gap-3 rounded-md border p-3 sm:grid-cols-3">
                        <label className="text-xs font-medium">
                          <T text="Identificación *" />
                          <input
                            value={calfDraft.tag}
                            onChange={(event) =>
                              setCalfDraft((current) => ({
                                ...current,
                                tag: event.target.value,
                              }))
                            }
                            className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm font-normal"
                            placeholder={translate("Caravana")}
                          />
                        </label>
                        <label className="text-xs font-medium">
                          <T text="Nombre" />
                          <input
                            value={calfDraft.name ?? ""}
                            onChange={(event) =>
                              setCalfDraft((current) => ({
                                ...current,
                                name: event.target.value,
                              }))
                            }
                            className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm font-normal"
                            placeholder={translate("Opcional")}
                          />
                        </label>
                        <label className="text-xs font-medium">
                          <T text="Sexo" />
                          <select
                            value={calfDraft.gender}
                            onChange={(event) =>
                              setCalfDraft((current) => ({
                                ...current,
                                gender: event.target
                                  .value as CalfInput["gender"],
                              }))
                            }
                            className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm font-normal"
                          >
                            <option value="MALE">
                              <T text="Macho" />
                            </option>
                            <option value="FEMALE">
                              <T text="Hembra" />
                            </option>
                          </select>
                        </label>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-11 w-full"
                        onClick={commitCalfDraft}
                      >
                        <Plus className="h-4 w-4" />
                        {editingCalfIndex == null
                          ? translate("Agregar ternero")
                          : translate("Guardar cambios")}
                      </Button>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-medium">
                          <T text="Terneros agregados" />
                        </h4>
                        <span className="text-xs text-muted-foreground">
                          {calves.length} <T text="terneros" />
                        </span>
                      </div>
                      <div className="max-h-56 divide-y overflow-y-auto rounded-md border">
                        {calves.length === 0 ? (
                          <p className="p-4 text-center text-sm text-muted-foreground">
                            <T text="Todavía no agregaste terneros." />
                          </p>
                        ) : (
                          calves.map((calf, index) => (
                            <div
                              key={`${calf.tag}-${index}`}
                              className="flex items-center gap-3 p-3 text-sm"
                            >
                              <span className="min-w-0 flex-1">
                                <span className="block font-medium">
                                  {calf.tag}
                                </span>
                                <span className="block truncate text-xs text-muted-foreground">
                                  {calf.name || translate("Sin nombre")}
                                  {" · "}
                                  {calf.gender === "MALE"
                                    ? translate("Macho")
                                    : translate("Hembra")}
                                </span>
                              </span>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title={translate("Editar ternero")}
                                onClick={() => editCalf(index)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                className="text-destructive hover:text-destructive"
                                title={translate("Quitar ternero")}
                                onClick={() => removeCalf(index)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                    <label className="block text-sm font-medium">
                      <T text="Corral para los terneros (opcional)" />
                      <select
                        value={corralId}
                        onChange={(event) => setCorralId(event.target.value)}
                        className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                      >
                        <option value="">
                          <T text="Sin asignar por ahora" />
                        </option>
                        {corrals.map((corral) => (
                          <option key={corral.id} value={corral.id}>
                            {corral.name} · {corral.capacidadDisponible}
                            <T text="libres" />
                          </option>
                        ))}
                      </select>
                      <span className="mt-1 block text-xs font-normal text-muted-foreground">
                        <T text="Si quiere asignar los terneros a corrales distintos, lo puede hacer desde el módulo de corrales." />
                      </span>
                    </label>
                  </>
                )}

                {recordType === "check" && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-sm font-medium">
                      <T text="Método" />
                      <select
                        value={method}
                        onChange={(event) =>
                          setMethod(event.target.value as typeof method)
                        }
                        className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                      >
                        <option value="RECTAL">
                          <T text="Tacto rectal" />
                        </option>
                        <option value="ULTRASOUND">
                          <T text="Ecografía" />
                        </option>
                      </select>
                    </label>
                    <label className="text-sm font-medium">
                      <T text="Diagnóstico" />
                      <select
                        value={diagnosis}
                        onChange={(event) =>
                          setDiagnosis(event.target.value as typeof diagnosis)
                        }
                        className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                      >
                        <option value="PREGNANT">
                          <T text="Preñada" />
                        </option>
                        <option value="NOT_PREGNANT">
                          <T text="Vacía" />
                        </option>
                      </select>
                    </label>
                  </div>
                )}

                {recordType === "loss" && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-sm font-medium">
                      <T text="Tipo de pérdida" />
                      <select
                        value={lossType}
                        onChange={(event) =>
                          setLossType(event.target.value as typeof lossType)
                        }
                        className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                      >
                        {Object.entries(lossLabels).map(([value, label]) => (
                          <option key={value} value={value}>
                            {translate(label)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-sm font-medium">
                      <T text="Causa probable" />
                      <input
                        value={probableCause}
                        onChange={(event) =>
                          setProbableCause(event.target.value)
                        }
                        className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                        placeholder={translate("Opcional")}
                      />
                    </label>
                  </div>
                )}

                <label className="block text-sm font-medium">
                  <T text="Observaciones" />
                  <textarea
                    value={observation}
                    onChange={(event) => setObservation(event.target.value)}
                    className="mt-1.5 min-h-20 w-full rounded-md border bg-background p-3 font-normal"
                  />
                </label>
              </>
            )}

            <div className="flex justify-end gap-2 border-t pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => close(false)}
              >
                <T text="Cancelar" />
              </Button>
              {wizardStep !== "preview" ? (
                <Button type="button" onClick={goWizardNext}>
                  <T text="Siguiente" />
                </Button>
              ) : (
                <Button
                  type="button"
                  disabled={
                    isSubmitting ||
                    isLoading ||
                    !confirmArmed ||
                    (!assignOnly && !availableBreedings.length)
                  }
                  onClick={() => void confirmRecord()}
                >
                  {isSubmitting
                    ? assignOnly
                      ? translate("Asignando...")
                      : translate("Guardando...")
                    : assignOnly
                      ? translate("Asignar tarea")
                      : translate("Confirmar registro")}
                </Button>
              )}
            </div>
          </form>
        )}
      </DialogPopup>
    </Dialog>
  );
}

function RecordCard({
  icon: Icon,
  title,
  description,
  disabled,
  onClick,
}: {
  icon: typeof Baby;
  title: string;
  description: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-24 items-center gap-4 rounded-lg border bg-card p-4 text-left transition-colors hover:border-primary/50 hover:bg-muted/30 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
        <Icon className="h-5 w-5" />
      </span>
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">
          {description}
        </span>
      </span>
    </button>
  );
}
