"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import {
  activityToday,
  deadlineMaximum,
  animalDateMinimum,
  laterCalendarDay,
  recordDateError,
} from "../dates";

import {
  ArrowLeft,
  Check,
  Dna,
  FileSpreadsheet,
  HeartPulse,
  Plus,
  Scale,
  Syringe,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { PowerSyncContext } from "@powersync/react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { farmIdOf } from "@/features/auth/farm";
import type { Animal } from "@/features/herd/types";
import { ApiError } from "@/lib/api/client";
import { isAssigningToOther } from "../assign";
import {
  saveInseminationOffline,
  savePendingActivityOffline,
  saveVaccineOffline,
  saveVaccinationOffline,
  saveWeightingOffline,
} from "../offline";
import {
  downloadLocalWeightingTemplate,
  importWeightingsLocally,
} from "../weighting-excel";
import { createActivity, type Activity, type ActivityCategory } from "../api";
import {
  ActivityFields,
  activityFieldsPayload,
  emptyActivityFields,
} from "./ActivityFields";
import { ActivityStepper, type ActivityWizardStep } from "./ActivityStepper";
import { PreviewActivityStep } from "./steps/PreviewActivityStep";
import { ReproductiveRegistrationDialog } from "./ReproductiveRegistrationDialog";
import {
  createArtificialInseminationRequest,
  createVaccineRequest,
  createVaccinationRequest,
  createWeightingRequest,
  downloadWeightingTemplateRequest,
  importWeightingsRequest,
  listVaccinesRequest,
  listLivestockAnimalsRequest,
  type BreedingServiceType,
  type ImportReport,
  type VaccineOption,
} from "../records-api";

interface ActivityRegistrationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void | Promise<void>;
  /** Completar una tarea PENDING asignada (salta a datos específicos). */
  pendingActivity?: Activity | null;
}

type Stage = "categories" | "insemination" | "vaccination" | "weighting";
type WeightingMode = "manual" | "bulk";

function stageFromCategory(category: ActivityCategory): Stage | null {
  if (category === "VACCINATION") return "vaccination";
  if (category === "WEIGHING") return "weighting";
  if (category === "INSEMINATION") return "insemination";
  return null;
}

function categoryFromStage(stage: Stage): ActivityCategory | null {
  if (stage === "vaccination") return "VACCINATION";
  if (stage === "weighting") return "WEIGHING";
  if (stage === "insemination") return "INSEMINATION";
  return null;
}

function suggestedDoseOf(vaccine?: VaccineOption | null): string {
  if (!vaccine?.dose) return "";
  const numeric = Number.parseFloat(String(vaccine.dose).replace(",", "."));
  return Number.isFinite(numeric) && numeric > 0 ? String(numeric) : "";
}

export function ActivityRegistrationDialog({
  open,
  onOpenChange,
  onSuccess,
  pendingActivity = null,
}: ActivityRegistrationDialogProps) {
  const translate = useT();
  const { token, user } = useAuth();
  const db = useContext(PowerSyncContext);
  const [activityFields, setActivityFields] = useState({
    ...emptyActivityFields,
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<Stage>("categories");
  const [wizardStep, setWizardStep] = useState<ActivityWizardStep>("common");
  const [reproductiveOpen, setReproductiveOpen] = useState(false);
  const offline = typeof navigator !== "undefined" && !navigator.onLine;
  const assignOnly =
    !pendingActivity && isAssigningToOther(user?.id, activityFields);
  const completingId = pendingActivity?.id;
  const [mode, setMode] = useState<WeightingMode>("manual");
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [vaccines, setVaccines] = useState<VaccineOption[]>([]);
  const [selectedAnimalIds, setSelectedAnimalIds] = useState<string[]>([]);
  const [weights, setWeights] = useState<Record<string, string>>({});
  const [selectedVaccineId, setSelectedVaccineId] = useState("");
  const [fatherId, setFatherId] = useState("");
  const [breedingType, setBreedingType] =
    useState<BreedingServiceType>("ARTIFICIAL_INSEMINATION");
  const [date, setDate] = useState(() => activityToday());
  const [doses, setDoses] = useState<Record<string, string>>({});
  const [addVaccinationAnimalId, setAddVaccinationAnimalId] = useState("");
  const [observation, setObservation] = useState("");
  const [search, setSearch] = useState("");
  const [showVaccineForm, setShowVaccineForm] = useState(false);
  const [customVaccine, setCustomVaccine] = useState({
    name: "",
    dose: "",
    administrationRoute: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importReport, setImportReport] = useState<ImportReport | null>(null);
  /** Persiste el archivo al cambiar de paso (el input se desmonta en preview). */
  const [selectedBulkFile, setSelectedBulkFile] = useState<File | null>(null);
  /** Evita que el mismo click de "Siguiente" dispare "Asignar/Confirmar" al cambiar el botón. */
  const [confirmArmed, setConfirmArmed] = useState(false);

  useEffect(() => {
    if (!open || !pendingActivity) return;
    const nextStage = stageFromCategory(pendingActivity.category);
    if (!nextStage) return;
    setStage(nextStage);
    setWizardStep("specific");
    setActivityFields({
      title: pendingActivity.title,
      description: pendingActivity.description ?? "",
      priority: pendingActivity.priority,
      expirationDate: pendingActivity.expirationDate?.slice(0, 10) ?? "",
      responsibleId: pendingActivity.responsibleId ?? "",
    });
    if (pendingActivity.Animal?.id) {
      const animalId = pendingActivity.Animal.id;
      setSelectedAnimalIds([animalId]);
      setDoses((current) =>
        current[animalId] !== undefined ? current : { ...current, [animalId]: "" },
      );
    }
  }, [open, pendingActivity]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    async function loadOptions() {
      setIsLoading(true);
      setError(null);
      try {
        let animalPages: Animal[] = [];
        let vaccineOptions: VaccineOption[] = [];

        // Preferir SQLite siempre que exista: funciona online y offline.
        if (db) {
          const animalRows = await db.getAll<{
            id: string;
            tag: string;
            name: string | null;
            gender: string;
            birthDate: string | null;
            registerDate: string | null;
            status: string | null;
          }>(
            `SELECT id, tag, name, gender, birthDate, registerDate, status
             FROM Animal
             WHERE status IS NULL OR status = 'ACTIVE'
             ORDER BY tag`,
          );
          animalPages = animalRows.map(
            (row) =>
              ({
                id: row.id,
                tag: row.tag,
                name: row.name,
                gender: row.gender,
                color: null,
                category: null,
                breed: null,
                birthDate: row.birthDate,
                observation: null,
                status: (row.status as Animal["status"]) ?? "ACTIVE",
                registerDate: row.registerDate ?? "",
                updateDate: row.registerDate ?? "",
                currentCorralId: null,
              }) as Animal,
          );
          const vaccineRows = await db.getAll<{
            id: string;
            name: string;
            dose: string | null;
            administrationRoute: string | null;
            type: string | null;
          }>(
            `SELECT id, name, dose, administrationRoute, type
             FROM Vaccine
             WHERE status IS NULL OR status = 'ACTIVE'
             ORDER BY name`,
          );
          vaccineOptions = vaccineRows.map((row) => ({
            id: row.id,
            name: row.name,
            lot: null,
            dose: row.dose,
            administrationRoute: row.administrationRoute,
            description: row.type,
          }));
        }

        // Si no hay datos locales y hay red, completar desde la API.
        if (
          token &&
          !offline &&
          (animalPages.length === 0 || vaccineOptions.length === 0)
        ) {
          const authToken = token;
          const [apiAnimals, apiVaccines] = await Promise.all([
            animalPages.length === 0
              ? (async () => {
                  const all: Animal[] = [];
                  let page = 1;
                  let total = 0;
                  do {
                    const response = await listLivestockAnimalsRequest(
                      authToken,
                      {
                        page,
                        limit: 100,
                        status: "ACTIVE",
                      },
                    );
                    all.push(...response.items);
                    total = response.total;
                    page++;
                  } while (all.length < total);
                  return all;
                })()
              : Promise.resolve(animalPages),
            vaccineOptions.length === 0
              ? listVaccinesRequest(authToken)
              : Promise.resolve(vaccineOptions),
          ]);
          animalPages = apiAnimals;
          vaccineOptions = apiVaccines;
        }

        if (!db && !token) {
          throw new Error("No hay sesión ni base local para cargar datos.");
        }

        if (!cancelled) {
          setAnimals(animalPages);
          setVaccines(vaccineOptions);
          setSelectedVaccineId(
            (current) => current || vaccineOptions[0]?.id || "",
          );
          if (animalPages.length === 0 && (offline || !token)) {
            setError(
              "No hay animales en el dispositivo. Conéctate una vez para sincronizar el hato.",
            );
          }
        }
      } catch (err) {
        if (!cancelled)
          setError(
            err instanceof ApiError
              ? err.message
              : err instanceof Error
                ? err.message
                : "No se pudieron cargar los datos de la actividad.",
          );
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void loadOptions();
    return () => {
      cancelled = true;
    };
  }, [open, token, offline, db]);

  useEffect(() => {
    if (!open) {
      if (fileInputRef.current) fileInputRef.current.value = "";
      setSelectedBulkFile(null);
    }
  }, [open]);

  function assignBulkFile(file: File | null | undefined) {
    if (!file) {
      if (fileInputRef.current) fileInputRef.current.value = "";
      setSelectedBulkFile(null);
      return;
    }
    if (fileInputRef.current) {
      const transfer = new DataTransfer();
      transfer.items.add(file);
      fileInputRef.current.files = transfer.files;
    }
    setSelectedBulkFile(file);
    setError(null);
  }

  const visibleAnimals = useMemo(() => {
    const query = normalizeSearch(search);
    if (!query) return animals;
    return animals.filter((animal) => {
      const tag = normalizeSearch(animal.tag);
      const name = normalizeSearch(animal.name ?? "");
      return tag.includes(query) || name.includes(query);
    });
  }, [animals, search]);

  const dateAnimals = animals.filter(
    (animal) =>
      selectedAnimalIds.includes(animal.id) ||
      (stage === "insemination" && animal.id === fatherId),
  );
  const animalDateMin = dateAnimals.length
    ? animalDateMinimum(dateAnimals)
    : (animals
        .map((animal) => (animal.birthDate ?? animal.registerDate).slice(0, 10))
        .sort()[0] ?? "1900-01-01");
  const dateMinimum =
    stage === "insemination"
      ? laterCalendarDay(animalDateMin, activityToday())
      : animalDateMin;

  function resetAndClose(nextOpen: boolean) {
    if (!nextOpen) {
      setActivityFields({ ...emptyActivityFields });
      setStage("categories");
      setWizardStep("common");
      setConfirmArmed(false);
      setMode("manual");
      setSelectedAnimalIds([]);
      setFatherId("");
      setBreedingType("ARTIFICIAL_INSEMINATION");
      setWeights({});
      setDoses({});
      setAddVaccinationAnimalId("");
      setObservation("");
      setSearch("");
      setError(null);
      setImportReport(null);
      setSelectedBulkFile(null);
      setShowVaccineForm(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
    onOpenChange(nextOpen);
  }

  function pickStage(next: Stage) {
    setStage(next);
    setWizardStep("common");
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
      if (pendingActivity) {
        resetAndClose(false);
        return;
      }
      setWizardStep("common");
      return;
    }
    if (pendingActivity) {
      resetAndClose(false);
      return;
    }
    setStage("categories");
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
        setConfirmArmed(false);
        window.setTimeout(() => setConfirmArmed(true), 400);
      } else {
        setConfirmArmed(false);
        setWizardStep("specific");
      }
      return;
    }
    if (wizardStep === "specific") {
      if (stage === "vaccination") {
        if (!selectedVaccineId || !selectedAnimalIds.length) {
          setError("Selecciona una vacuna y al menos un animal.");
          return;
        }
        const doseRecords = selectedAnimalIds.map((animalId) => ({
          animalId,
          doseAmount: Number(doses[animalId]),
        }));
        if (
          doseRecords.some(
            (record) =>
              !Number.isFinite(record.doseAmount) || record.doseAmount <= 0,
          )
        ) {
          setError(
            "Ingresa una dosis mayor a cero para cada animal seleccionado.",
          );
          return;
        }
      }
      if (
        stage === "insemination" &&
        (!fatherId || !selectedAnimalIds.length)
      ) {
        setError("Selecciona un toro y al menos una hembra.");
        return;
      }
      if (stage === "insemination") {
        const dateError = recordDateError(
          date,
          dateMinimum,
          "La fecha de servicio no puede ser anterior a hoy.",
        );
        if (dateError) {
          setError(dateError);
          return;
        }
      }
      if (stage === "weighting" && mode === "manual") {
        const records = selectedAnimalIds.map((animalId) => ({
          animalId,
          weight: Number(weights[animalId]),
        }));
        if (
          !records.length ||
          records.some((r) => !Number.isFinite(r.weight) || r.weight <= 0)
        ) {
          setError(
            "Selecciona animales e ingresa un peso mayor a cero para cada uno.",
          );
          return;
        }
      }
      if (stage === "weighting" && mode === "bulk" && !selectedBulkFile) {
        setError("Selecciona un archivo Excel o CSV para continuar.");
        return;
      }
      setError(null);
      setWizardStep("preview");
      setConfirmArmed(false);
      window.setTimeout(() => setConfirmArmed(true), 400);
    }
  }

  async function submitAssignment() {
    if (submittingRef.current) return;
    const category = categoryFromStage(stage);
    if (!category) {
      setError("Selecciona un tipo de actividad.");
      return;
    }
    submittingRef.current = true;
    setIsSubmitting(true);
    setError(null);
    try {
      const ownerId = user?.id;
      const fields: typeof activityFields = {
        ...activityFields,
        responsibleId:
          (user?.role === "OWNER"
            ? activityFields.responsibleId?.trim()
            : undefined) ||
          user?.id ||
          "",
      };
      // Local-first: con PowerSync no depende de la red.
      if (db && ownerId) {
        await savePendingActivityOffline(db, ownerId, category, fields);
      } else if (token && !offline) {
        await createActivity(token, {
          ...activityFieldsPayload(fields),
          category,
        });
      } else {
        setError("No hay sesión ni base local para guardar offline.");
        return;
      }
      window.dispatchEvent(new Event("arreo:activities-changed"));
      await onSuccess();
      resetAndClose(false);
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

  const typeLabel =
    stage === "vaccination"
      ? "Vacunación"
      : stage === "insemination"
        ? breedingType === "NATURAL_MATING"
          ? "Monta natural"
          : "Inseminación artificial"
        : mode === "manual"
          ? "Pesaje"
          : "Carga masiva de pesajes";

  function toggleAnimal(animalId: string) {
    setSelectedAnimalIds((current) =>
      current.includes(animalId)
        ? current.filter((id) => id !== animalId)
        : [...current, animalId],
    );
  }

  function toggleVisibleAnimals(animalsToToggle = visibleAnimals) {
    const visibleIds = animalsToToggle.map((animal) => animal.id);
    const allVisibleSelected =
      visibleIds.length > 0 &&
      visibleIds.every((id) => selectedAnimalIds.includes(id));
    setSelectedAnimalIds((current) =>
      allVisibleSelected
        ? current.filter((id) => !visibleIds.includes(id))
        : [...new Set([...current, ...visibleIds])],
    );
  }

  const selectedVaccine = vaccines.find(
    (vaccine) => vaccine.id === selectedVaccineId,
  );
  const availableVaccinationAnimals = animals.filter(
    (animal) => !selectedAnimalIds.includes(animal.id),
  );

  function defaultDoseForAnimal() {
    return suggestedDoseOf(selectedVaccine);
  }

  function removeVaccinationAnimal(animalId: string) {
    setSelectedAnimalIds((current) =>
      current.filter((id) => id !== animalId),
    );
    setDoses((current) => {
      const next = { ...current };
      delete next[animalId];
      return next;
    });
  }

  function openInsemination() {
    setReproductiveOpen(false);
    pickStage("insemination");
    setSelectedAnimalIds([]);
    onOpenChange(true);
  }

  async function handleCreateVaccine() {
    if (!customVaccine.name.trim()) {
      setError("El nombre de la vacuna es obligatorio.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const farmId = user ? farmIdOf(user) : undefined;
      let vaccine: VaccineOption;
      if (db && farmId) {
        vaccine = await saveVaccineOffline(db, farmId, {
          name: customVaccine.name,
          dose: customVaccine.dose || null,
          administrationRoute: customVaccine.administrationRoute || null,
        });
      } else if (token && !offline) {
        vaccine = await createVaccineRequest(token, {
          name: customVaccine.name,
          lot: null,
          dose: customVaccine.dose || null,
          administrationRoute: customVaccine.administrationRoute || null,
          description: null,
        });
      } else {
        throw new Error("No hay sesión ni base local para guardar la vacuna.");
      }
      setVaccines((current) =>
        [...current, vaccine].sort((left, right) =>
          left.name.localeCompare(right.name),
        ),
      );
      setSelectedVaccineId(vaccine.id);
      setCustomVaccine({
        name: "",
        dose: "",
        administrationRoute: "",
      });
      setShowVaccineForm(false);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "No se pudo guardar la vacuna.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function confirmVaccination() {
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
    if (!selectedVaccineId || selectedAnimalIds.length === 0) {
      setError("Selecciona una vacuna y al menos un animal.");
      return;
    }
    const doseRecords = selectedAnimalIds.map((animalId) => ({
      animalId,
      doseAmount: Number(doses[animalId]),
    }));
    if (
      doseRecords.some(
        (record) =>
          !Number.isFinite(record.doseAmount) || record.doseAmount <= 0,
      )
    ) {
      setError("Ingresa una dosis mayor a cero para cada animal seleccionado.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const farmId = user ? farmIdOf(user) : undefined;
      const activityPayload = {
        ...activityFieldsPayload(activityFields),
        ...(completingId ? { id: completingId } : {}),
      };
      if (db && farmId) {
        const batchId = crypto.randomUUID();
        for (const [index, record] of doseRecords.entries()) {
          await saveVaccinationOffline(db, farmId, activityFields, {
            animalId: record.animalId,
            vaccineId: selectedVaccineId,
            date,
            doseAmount: record.doseAmount,
            observation: observation || undefined,
            existingActivityId:
              completingId && index === 0 ? completingId : undefined,
            batchId,
          });
        }
      } else if (token && !offline) {
        await createVaccinationRequest(token, {
          ...activityPayload,
          vaccineId: selectedVaccineId,
          date,
          observation: observation || undefined,
          records: doseRecords,
        });
      } else {
        setError("No hay sesión ni base local para guardar offline.");
        return;
      }
      window.dispatchEvent(new Event("arreo:activities-changed"));
      try {
        await onSuccess();
      } catch {
        /* el listado puede fallar sin red; el registro ya quedó local */
      }
      resetAndClose(false);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "No se pudo registrar la vacunación.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function confirmWeighting() {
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
    const records = selectedAnimalIds.map((animalId) => ({
      animalId,
      weight: Number(weights[animalId]),
    }));
    if (
      !records.length ||
      records.some(
        (record) => !Number.isFinite(record.weight) || record.weight <= 0,
      )
    ) {
      setError(
        "Selecciona animales e ingresa un peso mayor a cero para cada uno.",
      );
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const farmId = user ? farmIdOf(user) : undefined;
      const activityPayload = {
        ...activityFieldsPayload(activityFields),
        ...(completingId ? { id: completingId } : {}),
      };
      if (db && farmId) {
        await saveWeightingOffline(db, farmId, activityFields, {
          date,
          observation: observation || undefined,
          records,
          existingActivityId: completingId,
        });
      } else if (token && !offline) {
        await createWeightingRequest(token, {
          ...activityPayload,
          date,
          observation: observation || undefined,
          records,
        });
      } else {
        setError("No hay sesión ni base local para guardar offline.");
        return;
      }
      window.dispatchEvent(new Event("arreo:activities-changed"));
      try {
        await onSuccess();
      } catch {
        /* el listado puede fallar sin red; el registro ya quedó local */
      }
      resetAndClose(false);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "No se pudo registrar el pesaje.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleTemplateDownload() {
    setIsDownloading(true);
    setError(null);
    try {
      if (db || offline || !token) {
        await downloadLocalWeightingTemplate();
      } else {
        await downloadWeightingTemplateRequest(token);
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo descargar la plantilla.",
      );
    } finally {
      setIsDownloading(false);
    }
  }

  async function handleBulkUpload() {
    const file = selectedBulkFile ?? fileInputRef.current?.files?.[0] ?? null;
    if (!activityFields.title.trim()) {
      setError("El título de la actividad es obligatorio.");
      return;
    }
    if (!file) {
      setError("Selecciona un archivo Excel o CSV para continuar.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    setImportReport(null);
    try {
      const farmId = user ? farmIdOf(user) : undefined;
      let report: ImportReport;
      if (db && farmId) {
        report = await importWeightingsLocally(
          db,
          farmId,
          activityFieldsPayload(activityFields),
          file,
          { existingActivityId: completingId },
        );
      } else if (token && !offline) {
        report = await importWeightingsRequest(
          token,
          file,
          activityFieldsPayload(activityFields),
        );
      } else {
        setError("No hay sesión ni base local para guardar offline.");
        return;
      }
      setImportReport(report);
      if (report.successCount) {
        window.dispatchEvent(new Event("arreo:activities-changed"));
        try {
          await onSuccess();
        } catch {
          /* ignore reload errors offline */
        }
        if (completingId) resetAndClose(false);
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "No se pudo procesar el archivo.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function confirmInsemination() {
    if (!confirmArmed) return;
    if (assignOnly) {
      await submitAssignment();
      return;
    }
    const dateError = recordDateError(
      date,
      dateMinimum,
      "La fecha de servicio no puede ser anterior a hoy.",
    );
    if (dateError) {
      setError(dateError);
      return;
    }
    if (!fatherId || selectedAnimalIds.length === 0) {
      setError("Selecciona un toro y al menos una hembra.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const farmId = user ? farmIdOf(user) : undefined;
      const activityPayload = {
        ...activityFieldsPayload(activityFields),
        ...(completingId ? { id: completingId } : {}),
      };
      if (db && farmId) {
        const batchId = crypto.randomUUID();
        for (const [index, motherId] of selectedAnimalIds.entries()) {
          await saveInseminationOffline(db, farmId, activityFields, {
            fatherId,
            motherId,
            date,
            type: breedingType,
            batchId,
            existingActivityId:
              completingId && index === 0 ? completingId : undefined,
          });
        }
      } else if (token && !offline) {
        await createArtificialInseminationRequest(token, {
          ...activityPayload,
          fatherId,
          motherIds: selectedAnimalIds,
          date,
          type: breedingType,
          observation: observation || undefined,
        });
      } else {
        setError("No hay sesión ni base local para guardar offline.");
        return;
      }
      window.dispatchEvent(new Event("arreo:activities-changed"));
      try {
        await onSuccess();
      } catch {
        /* ignore reload errors offline */
      }
      resetAndClose(false);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "No se pudo registrar la inseminación.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function blockImplicitSubmit(event: React.FormEvent) {
    event.preventDefault();
  }

  return (
    <>
      <Dialog open={open} onOpenChange={resetAndClose}>
        <DialogPopup className="max-h-[85vh] overflow-y-auto border-border bg-card p-0">
          <div className="sticky top-0 z-10 border-b bg-card px-6 py-5 pr-14">
            <div className="flex items-start gap-3">
              {stage !== "categories" && (
                <button
                  type="button"
                  onClick={goWizardBack}
                  className="mt-0.5 rounded-md p-1 text-muted-foreground hover:bg-muted"
                  aria-label={translate("Volver")}
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              <div className="min-w-0 flex-1">
                <DialogTitle>
                  {pendingActivity
                    ? `Completar: ${pendingActivity.title}`
                    : stage === "categories"
                      ? translate("Registrar nueva actividad")
                      : stage === "vaccination"
                        ? translate("Registrar Vacunación")
                        : stage === "insemination"
                          ? breedingType === "NATURAL_MATING"
                            ? translate("Registrar monta natural")
                            : translate("Registrar inseminación artificial")
                          : mode === "manual"
                            ? "Registrar Pesaje"
                            : translate("Carga masiva de Pesajes")}
                </DialogTitle>
                <DialogDescription>
                  {stage === "categories"
                    ? translate(
                        "Selecciona el tipo de registro que deseas realizar.",
                      )
                    : wizardStep === "common"
                      ? assignOnly
                        ? "Paso 1: datos de la tarea a asignar."
                        : translate(
                            "Paso 1: título, prioridad, responsable y fecha de expiración.",
                          )
                      : wizardStep === "specific"
                        ? translate(
                            "Paso 2: datos específicos del tipo de actividad.",
                          )
                        : assignOnly
                          ? translate(
                              "Confirmá la asignación. El responsable completará el registro después.",
                            )
                          : translate("Paso 3: revisá y confirmá el registro.")}
                </DialogDescription>
              </div>
            </div>
            {stage !== "categories" && (
              <ActivityStepper
                current={wizardStep}
                assignOnly={assignOnly}
                className="mt-4"
              />
            )}
          </div>

          <div className="space-y-5 p-6">
            {stage === "categories" && (
              <div className="grid grid-cols-1 gap-3">
                {[
                  {
                    title: "Vacunación",
                    description: "Registrar aplicación de vacunas",
                    icon: Syringe,
                    color: "text-red-600 bg-red-500/10",
                    action: () => pickStage("vaccination"),
                  },
                  {
                    title: "Pesaje",
                    description: "Registrar peso de animales",
                    icon: Scale,
                    color: "text-blue-600 bg-blue-500/10",
                    action: () => pickStage("weighting"),
                  },
                  {
                    title: "Actividades Reproductivas",
                    description: "Inseminación, partos y tactos",
                    icon: HeartPulse,
                    color: "text-pink-600 bg-pink-500/10",
                    action: () => {
                      resetAndClose(false);
                      setReproductiveOpen(true);
                    },
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.title}
                      type="button"
                      onClick={item.action}
                      className="flex min-h-24 items-center gap-4 rounded-lg border bg-card p-4 text-left transition-colors hover:border-primary/50 hover:bg-muted/30"
                    >
                      <span
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-md ${item.color}`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <span>
                        <span className="block font-semibold">
                          {translate(item.title)}
                        </span>
                        <span className="mt-0.5 block text-sm text-muted-foreground">
                          {translate(item.description)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {stage !== "categories" && (
              <>
                {isLoading && (
                  <p className="text-sm text-muted-foreground">
                    <T text="Cargando animales y vacunas..." />
                  </p>
                )}
                {error && (
                  <p
                    role="alert"
                    className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
                  >
                    {translate(error)}
                  </p>
                )}
              </>
            )}

            {stage === "insemination" && (
              <form onSubmit={blockImplicitSubmit} className="space-y-5">
                {wizardStep === "common" && (
                  <ActivityFields
                    value={activityFields}
                    onChange={setActivityFields}
                  />
                )}
                {wizardStep === "preview" && (
                  <PreviewActivityStep
                    typeLabel={typeLabel}
                    fields={activityFields}
                    offline={offline}
                    assignOnly={assignOnly}
                    specificSummary={
                      <ul className="list-disc space-y-1 pl-4">
                        <li>
                          <T text="Tipo:" />{" "}
                          {breedingType === "NATURAL_MATING"
                            ? translate("Monta natural")
                            : translate("Inseminación artificial")}
                        </li>
                        <li>
                          <T text="Fecha:" /> {date}
                        </li>
                        <li>
                          <T text="Toro:" />{" "}
                          {animals.find((a) => a.id === fatherId)?.tag ?? "—"}
                        </li>
                        <li>
                          <T text="Hembras:" /> {selectedAnimalIds.length}
                        </li>
                      </ul>
                    }
                  />
                )}
                {wizardStep === "specific" && (
                  <>
                    <h3 className="text-sm font-semibold">
                      <T text="Datos específicos del registro" />
                    </h3>
                    <div className="grid gap-4 md:grid-cols-2">
                      <label className="text-sm font-medium md:col-span-2">
                        <T text="Tipo de servicio" />
                        <span className="text-destructive">*</span>
                        <select
                          required
                          value={breedingType}
                          onChange={(event) =>
                            setBreedingType(
                              event.target.value as BreedingServiceType,
                            )
                          }
                          className="mt-1.5 h-11 w-full rounded-md border bg-background px-3 font-normal"
                        >
                          <option value="ARTIFICIAL_INSEMINATION">
                            <T text="Inseminación artificial" />
                          </option>
                          <option value="NATURAL_MATING">
                            <T text="Monta natural" />
                          </option>
                        </select>
                      </label>
                      <label className="text-sm font-medium">
                        <T text="Fecha de Servicio" />
                        <span className="text-destructive">*</span>
                        <input
                          required
                          type="date"
                          min={dateMinimum}
                          max={deadlineMaximum()}
                          value={date}
                          onChange={(event) => setDate(event.target.value)}
                          className="mt-1.5 h-11 w-full rounded-md border bg-background px-3 font-normal"
                        />
                      </label>
                      <label className="text-sm font-medium">
                        <T text="Nombre del Toro" />
                        <span className="text-destructive">*</span>
                        <select
                          required
                          value={fatherId}
                          onChange={(event) => setFatherId(event.target.value)}
                          className="mt-1.5 h-11 w-full rounded-md border bg-background px-3 font-normal"
                        >
                          <option value="">
                            <T text="Seleccionar toro" />
                          </option>
                          {animals
                            .filter((animal) => animal.gender === "MALE")
                            .map((animal) => (
                              <option key={animal.id} value={animal.id}>
                                {animal.tag}
                                {animal.name ? ` · ${animal.name}` : ""}
                              </option>
                            ))}
                        </select>
                        <span className="mt-1 block text-xs font-normal text-muted-foreground">
                          <T text="Solo aparecen toros activos registrados en la granja." />
                        </span>
                      </label>
                    </div>
                    {fatherId && (
                      <div className="rounded-md bg-muted/40 p-4">
                        <p className="text-sm font-medium">
                          <T text="Datos del toro" />
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {
                            animals.find((animal) => animal.id === fatherId)
                              ?.tag
                          }
                          {animals.find((animal) => animal.id === fatherId)
                            ?.breed
                            ? ` · ${animals.find((animal) => animal.id === fatherId)?.breed?.replaceAll("_", " ")}`
                            : translate(" · Sin raza registrada")}
                        </p>
                      </div>
                    )}
                    <AnimalPicker
                      title={translate("Hembras elegibles")}
                      animals={visibleAnimals.filter(
                        (animal) => animal.gender === "FEMALE",
                      )}
                      total={
                        animals.filter((animal) => animal.gender === "FEMALE")
                          .length
                      }
                      selectedIds={selectedAnimalIds}
                      search={search}
                      onSearch={setSearch}
                      onToggle={toggleAnimal}
                      onToggleVisible={() =>
                        toggleVisibleAnimals(
                          visibleAnimals.filter(
                            (animal) => animal.gender === "FEMALE",
                          ),
                        )
                      }
                      emptyMessage="No hay hembras activas disponibles."
                    />
                    <p className="text-xs text-muted-foreground">
                      <T text="Puedes seleccionar varias hembras; el mismo toro quedará registrado en cada servicio." />
                    </p>
                    <div className="rounded-md border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">
                      <T text="Fecha probable de parto:" />{" "}
                      {date
                        ? formatExpectedDueDate(date)
                        : translate("Selecciona la fecha de servicio")}
                    </div>
                  </>
                )}
                <div className="flex justify-end gap-2 border-t pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => resetAndClose(false)}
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
                        !confirmArmed ||
                        (!assignOnly && (isLoading || !animals.length))
                      }
                      onClick={() => void confirmInsemination()}
                    >
                      <Dna className="h-4 w-4" />
                      {isSubmitting
                        ? assignOnly
                          ? translate("Asignando...")
                          : translate("Registrando...")
                        : assignOnly
                          ? translate("Asignar tarea")
                          : translate("Confirmar registro")}
                    </Button>
                  )}
                </div>
              </form>
            )}

            {stage === "vaccination" && (
              <form onSubmit={blockImplicitSubmit} className="space-y-5">
                {wizardStep === "common" && (
                  <ActivityFields
                    value={activityFields}
                    onChange={setActivityFields}
                  />
                )}
                {wizardStep === "preview" && (
                  <PreviewActivityStep
                    typeLabel={typeLabel}
                    fields={activityFields}
                    offline={offline}
                    assignOnly={assignOnly}
                    specificSummary={
                      <ul className="list-disc space-y-1 pl-4">
                        <li>
                          <T text="Fecha:" /> {date}
                        </li>
                        <li>
                          <T text="Vacuna:" />{" "}
                          {vaccines.find((v) => v.id === selectedVaccineId)
                            ?.name ?? "—"}
                        </li>
                        <li>
                          <T text="Animales:" /> {selectedAnimalIds.length}
                        </li>
                      </ul>
                    }
                  />
                )}
                {wizardStep === "specific" && (
                  <>
                    <h3 className="text-sm font-semibold">
                      <T text="Datos específicos del registro" />
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      <T text="Una vacuna y fecha para uno o varios animales." />
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
                        <T text="Vacuna" />
                        <span className="text-destructive">*</span>
                        <span className="flex gap-2">
                          <select
                            required
                            value={selectedVaccineId}
                            onChange={(event) => {
                              const nextId = event.target.value;
                              setSelectedVaccineId(nextId);
                              const suggested = suggestedDoseOf(
                                vaccines.find((item) => item.id === nextId),
                              );
                              if (!suggested) return;
                              setDoses((current) => {
                                const next = { ...current };
                                for (const animalId of selectedAnimalIds) {
                                  if (!next[animalId]?.trim()) {
                                    next[animalId] = suggested;
                                  }
                                }
                                return next;
                              });
                            }}
                            className="mt-0 h-11 min-w-0 flex-1 rounded-md border bg-background px-3 font-normal"
                          >
                            <option value="">
                              <T text="Seleccionar vacuna" />
                            </option>
                            {vaccines.map((vaccine) => (
                              <option key={vaccine.id} value={vaccine.id}>
                                {vaccine.name}
                                {vaccine.dose ? ` · ${vaccine.dose}` : ""}
                              </option>
                            ))}
                          </select>
                          <Button
                            type="button"
                            variant={showVaccineForm ? "secondary" : "outline"}
                            size="icon"
                            className="h-11 w-11 shrink-0"
                            title={translate("Agregar vacuna personalizada")}
                            aria-pressed={showVaccineForm}
                            onClick={() =>
                              setShowVaccineForm((current) => !current)
                            }
                          >
                            {showVaccineForm ? (
                              <X className="h-4 w-4" />
                            ) : (
                              <Plus className="h-4 w-4" />
                            )}
                          </Button>
                        </span>
                      </label>
                      <label className="space-y-1.5 text-sm font-medium">
                        <T text="Fecha de Vacunación" />{" "}
                        <span className="text-destructive">*</span>
                        <input
                          required
                          type="date"
                          min={dateMinimum}
                          max={deadlineMaximum()}
                          value={date}
                          onChange={(event) => setDate(event.target.value)}
                          className="h-11 w-full rounded-md border bg-background px-3 font-normal"
                        />
                      </label>
                      <label className="space-y-1.5 text-sm font-medium">
                        <T text="Observaciones" />
                        <input
                          value={observation}
                          onChange={(event) => setObservation(event.target.value)}
                          className="h-11 w-full rounded-md border bg-background px-3 font-normal"
                          placeholder={translate("Opcional")}
                        />
                      </label>
                    </div>
                    {selectedVaccine &&
                      (selectedVaccine.administrationRoute ||
                        selectedVaccine.dose) && (
                        <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                          {selectedVaccine.administrationRoute && (
                            <span className="rounded-md border px-2 py-1">
                              <T text="Vía:" />{" "}
                              {selectedVaccine.administrationRoute}
                            </span>
                          )}
                          {selectedVaccine.dose && (
                            <span className="rounded-md border px-2 py-1">
                              <T text="Dosis sugerida:" /> {selectedVaccine.dose}
                            </span>
                          )}
                        </div>
                      )}
                    {showVaccineForm && (
                      <div className="space-y-3 rounded-md border border-dashed bg-muted/15 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-medium">
                            <T text="Nueva vacuna de la granja" />
                          </p>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2"
                            onClick={() => setShowVaccineForm(false)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="text-sm font-medium sm:col-span-2">
                            <T text="Nombre" />
                            <span className="text-destructive">*</span>
                            <input
                              required
                              maxLength={80}
                              value={customVaccine.name}
                              onChange={(event) =>
                                setCustomVaccine({
                                  ...customVaccine,
                                  name: event.target.value,
                                })
                              }
                              className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                              placeholder={translate("Ej. Brucelosis")}
                            />
                          </label>
                          <label className="text-sm font-medium">
                            <T text="Dosis" />
                            <input
                              value={customVaccine.dose}
                              onChange={(event) =>
                                setCustomVaccine({
                                  ...customVaccine,
                                  dose: event.target.value,
                                })
                              }
                              className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                              placeholder={translate("1 dosis")}
                            />
                          </label>
                          <label className="text-sm font-medium">
                            <T text="Vía de administración" />
                            <input
                              value={customVaccine.administrationRoute}
                              onChange={(event) =>
                                setCustomVaccine({
                                  ...customVaccine,
                                  administrationRoute: event.target.value,
                                })
                              }
                              className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                              placeholder={translate("Intramuscular")}
                            />
                          </label>
                        </div>
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setShowVaccineForm(false)}
                          >
                            <T text="Cancelar" />
                          </Button>
                          <Button
                            type="button"
                            disabled={
                              isSubmitting || !customVaccine.name.trim()
                            }
                            onClick={() => void handleCreateVaccine()}
                          >
                            <T text="Guardar vacuna" />
                          </Button>
                        </div>
                      </div>
                    )}
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold">
                          <T text="Dosis por animal" />
                        </h3>
                        <span className="text-xs text-muted-foreground">
                          {selectedAnimalIds.length} <T text="líneas" />
                        </span>
                      </div>
                      <div className="max-h-56 divide-y overflow-y-auto rounded-md border">
                        {selectedAnimalIds.length === 0 ? (
                          <p className="p-4 text-center text-sm text-muted-foreground">
                            <T text="Agrega animales y define la dosis de cada uno." />
                          </p>
                        ) : (
                          selectedAnimalIds.map((animalId) => {
                            const animal = animals.find(
                              (item) => item.id === animalId,
                            );
                            return (
                              <div
                                key={animalId}
                                className="flex items-center gap-3 p-3 text-sm"
                              >
                                <span className="min-w-0 flex-1">
                                  <span className="block font-medium">
                                    {animal?.tag ?? "Animal"}
                                  </span>
                                  {animal?.name && (
                                    <span className="block truncate text-xs text-muted-foreground">
                                      {animal.name}
                                    </span>
                                  )}
                                </span>
                                <input
                                  required
                                  type="number"
                                  min="0.001"
                                  step="0.001"
                                  value={doses[animalId] ?? ""}
                                  onChange={(event) =>
                                    setDoses((current) => ({
                                      ...current,
                                      [animalId]: event.target.value,
                                    }))
                                  }
                                  className="h-9 w-24 rounded-md border bg-background px-2 text-right sm:w-28"
                                  aria-label={translate(
                                    `Dosis de ${animal?.tag ?? "animal"}`,
                                  )}
                                  placeholder={
                                    suggestedDoseOf(selectedVaccine) || "0"
                                  }
                                />
                                <span className="text-muted-foreground">
                                  <T text="dosis" />
                                </span>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  className="text-destructive hover:text-destructive"
                                  onClick={() =>
                                    removeVaccinationAnimal(animalId)
                                  }
                                  aria-label={translate("Quitar animal")}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            );
                          })
                        )}
                      </div>
                      <select
                        value={addVaccinationAnimalId}
                        onChange={(event) => {
                          setAddVaccinationAnimalId(event.target.value);
                          if (event.target.value) {
                            const animalId = event.target.value;
                            setSelectedAnimalIds((current) =>
                              current.includes(animalId)
                                ? current
                                : [...current, animalId],
                            );
                            setDoses((current) => ({
                              ...current,
                              [animalId]:
                                current[animalId] || defaultDoseForAnimal(),
                            }));
                            setAddVaccinationAnimalId("");
                          }
                        }}
                        className="h-11 w-full rounded-md border bg-background px-3 text-sm"
                      >
                        <option value="">
                          <T text="Agregar animal..." />
                        </option>
                        {availableVaccinationAnimals.map((animal) => (
                          <option key={animal.id} value={animal.id}>
                            {animal.tag}
                            {animal.name ? ` · ${animal.name}` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
                <div className="flex justify-end gap-2 border-t pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => resetAndClose(false)}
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
                        !confirmArmed ||
                        (!assignOnly && (isLoading || !animals.length))
                      }
                      onClick={() => void confirmVaccination()}
                    >
                      <Syringe className="h-4 w-4" />
                      {isSubmitting
                        ? assignOnly
                          ? translate("Asignando...")
                          : translate("Registrando...")
                        : assignOnly
                          ? translate("Asignar tarea")
                          : translate("Confirmar registro")}
                    </Button>
                  )}
                </div>
              </form>
            )}

            {stage === "weighting" && (
              <>
                {wizardStep === "specific" && (
                  <div className="flex w-full rounded-md border bg-muted/40 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMode("manual");
                        setError(null);
                      }}
                      className={`flex-1 rounded-sm px-3 py-2.5 text-sm ${mode === "manual" ? "bg-background font-medium shadow-sm" : "text-muted-foreground"}`}
                    >
                      <T text="Carga Manual" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode("bulk");
                        setError(null);
                      }}
                      className={`flex-1 rounded-sm px-3 py-2.5 text-sm ${mode === "bulk" ? "bg-background font-medium shadow-sm" : "text-muted-foreground"}`}
                    >
                      <T text="Carga Masiva" />
                    </button>
                  </div>
                )}
                {mode === "manual" ? (
                  <form onSubmit={blockImplicitSubmit} className="space-y-5">
                    {wizardStep === "common" && (
                      <ActivityFields
                        value={activityFields}
                        onChange={setActivityFields}
                      />
                    )}
                    {wizardStep === "preview" && (
                      <PreviewActivityStep
                        typeLabel={typeLabel}
                        fields={activityFields}
                        offline={offline}
                        assignOnly={assignOnly}
                        specificSummary={
                          <ul className="list-disc space-y-1 pl-4">
                            <li>
                              <T text="Fecha:" /> {date}
                            </li>
                            <li>
                              <T text="Animales:" /> {selectedAnimalIds.length}
                            </li>
                          </ul>
                        }
                      />
                    )}
                    {wizardStep === "specific" && (
                      <>
                        <h3 className="text-sm font-semibold">
                          <T text="Datos específicos del registro" />
                        </h3>
                        <div className="grid gap-4 md:grid-cols-2">
                          <label className="text-sm font-medium">
                            <T text="Fecha de Pesaje" />{" "}
                            <span className="text-destructive">*</span>
                            <input
                              required
                              type="date"
                              min={dateMinimum}
                              max={deadlineMaximum()}
                              value={date}
                              onChange={(event) => setDate(event.target.value)}
                              className="mt-1.5 h-11 w-full rounded-md border bg-background px-3 font-normal"
                            />
                          </label>
                          <label className="text-sm font-medium">
                            <T text="Observaciones" />
                            <textarea
                              value={observation}
                              onChange={(event) =>
                                setObservation(event.target.value)
                              }
                              className="mt-1.5 min-h-11 w-full rounded-md border bg-background px-3 py-2 font-normal"
                              placeholder={translate(
                                "Observaciones del pesaje...",
                              )}
                            />
                          </label>
                        </div>
                        <AnimalPicker
                          animals={visibleAnimals}
                          total={animals.length}
                          selectedIds={selectedAnimalIds}
                          search={search}
                          onSearch={setSearch}
                          onToggle={toggleAnimal}
                          onToggleVisible={toggleVisibleAnimals}
                          weights={weights}
                          onWeightChange={(animalId, value) =>
                            setWeights((current) => ({
                              ...current,
                              [animalId]: value,
                            }))
                          }
                        />
                      </>
                    )}
                    <div className="flex justify-end gap-2 border-t pt-4">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => resetAndClose(false)}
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
                            !confirmArmed ||
                            (!assignOnly && (isLoading || !animals.length))
                          }
                          onClick={() => void confirmWeighting()}
                        >
                          <Scale className="h-4 w-4" />
                          {isSubmitting
                            ? assignOnly
                              ? "Asignando..."
                              : translate("Registrando...")
                            : assignOnly
                              ? translate("Asignar tarea")
                              : translate("Confirmar registro")}
                        </Button>
                      )}
                    </div>
                  </form>
                ) : (
                  <div className="space-y-5">
                    {wizardStep === "common" && (
                      <ActivityFields
                        value={activityFields}
                        onChange={setActivityFields}
                      />
                    )}
                    {wizardStep === "preview" && (
                      <PreviewActivityStep
                        typeLabel={typeLabel}
                        fields={activityFields}
                        offline={offline}
                        assignOnly={assignOnly}
                        specificSummary={
                          <p>
                            <T text="Importación masiva desde archivo." />
                            {offline
                              ? ` ${translate("Se guardará en el dispositivo y se sincronizará al reconectar.")}`
                              : ""}
                          </p>
                        }
                      />
                    )}
                    {wizardStep === "specific" && (
                      <>
                        <div className="rounded-md border p-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <h3 className="font-semibold">
                                <T text="Seleccionar archivo" />
                              </h3>
                              <p className="mt-1 text-sm text-muted-foreground">
                                <T text="Sube un archivo Excel (.xlsx) o CSV con los datos de pesaje." />
                              </p>
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              disabled={isDownloading}
                              onClick={handleTemplateDownload}
                            >
                              <FileSpreadsheet className="h-4 w-4" />
                              {isDownloading
                                ? translate("Descargando...")
                                : translate("Descargar plantilla")}
                            </Button>
                          </div>
                          <label
                            className="mt-4 flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed bg-muted/20 p-4 text-center transition-colors hover:bg-muted/30 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
                            onDragOver={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                            }}
                            onDrop={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              assignBulkFile(event.dataTransfer.files?.[0]);
                            }}
                          >
                            <Upload className="h-7 w-7 text-muted-foreground" />
                            <span className="text-sm text-muted-foreground">
                              <T text="Arrastra tu archivo aquí o selecciónalo" />
                            </span>
                            {selectedBulkFile ? (
                              <span className="max-w-full truncate text-sm font-medium text-foreground">
                                {selectedBulkFile.name}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                <T text="Excel (.xlsx) o CSV" />
                              </span>
                            )}
                            <input
                              ref={fileInputRef}
                              type="file"
                              accept=".xlsx,.csv"
                              className="sr-only"
                              onChange={(event) =>
                                assignBulkFile(event.target.files?.[0])
                              }
                            />
                          </label>
                        </div>
                        <div className="rounded-md bg-muted/40 p-4 text-sm">
                          <p className="font-medium">
                            <T text="Columnas requeridas" />
                          </p>
                          <p className="mt-2 text-muted-foreground">
                            <T text="Identificación del animal y Peso (kg). Fecha y observaciones son opcionales." />
                          </p>
                        </div>
                        {importReport && (
                          <div className="space-y-2 rounded-md border p-4 text-sm">
                            <p className="flex items-center gap-2 font-medium">
                              <Check className="h-4 w-4 text-primary" />
                              {importReport.successCount} <T text="de" />{" "}
                              {importReport.totalRows}{" "}
                              <T text="pesajes registrados" />
                            </p>
                            {importReport.errors.length > 0 && (
                              <>
                                <p className="font-medium text-destructive">
                                  {importReport.errorCount}
                                  <T text="fila(s) con errores:" />
                                </p>
                                <ul className="max-h-36 space-y-1 overflow-y-auto text-muted-foreground">
                                  {importReport.errors.map((rowError) => (
                                    <li key={rowError.row}>
                                      <T text="Fila" /> {rowError.row}:{" "}
                                      {translate(rowError.reason)}
                                    </li>
                                  ))}
                                </ul>
                              </>
                            )}
                          </div>
                        )}
                      </>
                    )}
                    <div className="flex justify-end gap-2 border-t pt-4">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => resetAndClose(false)}
                      >
                        <T text="Cerrar" />
                      </Button>
                      {wizardStep !== "preview" && wizardStep !== "specific" ? (
                        <Button type="button" onClick={goWizardNext}>
                          <T text="Siguiente" />
                        </Button>
                      ) : wizardStep === "specific" ? (
                        <Button type="button" onClick={goWizardNext}>
                          <T text="Siguiente" />
                        </Button>
                      ) : assignOnly ? (
                        <Button
                          type="button"
                          disabled={isSubmitting || !confirmArmed}
                          onClick={() => void submitAssignment()}
                        >
                          {isSubmitting
                            ? translate("Asignando...")
                            : translate("Asignar tarea")}
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          disabled={isSubmitting || isLoading}
                          onClick={() => void handleBulkUpload()}
                        >
                          <Upload className="h-4 w-4" />
                          {isSubmitting
                            ? translate("Procesando...")
                            : translate("Confirmar y subir")}
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </DialogPopup>
      </Dialog>
      <ReproductiveRegistrationDialog
        open={reproductiveOpen}
        onOpenChange={setReproductiveOpen}
        onSuccess={onSuccess}
        onOpenInsemination={openInsemination}
      />
    </>
  );
}

function formatExpectedDueDate(date: string) {
  const dueDate = new Date(`${date}T12:00:00`);
  dueDate.setDate(dueDate.getDate() + 283);
  return dueDate.toLocaleDateString("es", { dateStyle: "long" });
}

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .trim()
    .toLocaleLowerCase();
}

function AnimalPicker({
  title = "Animales",
  emptyMessage = "No se encontraron animales activos.",
  animals,
  total,
  selectedIds,
  search,
  onSearch,
  onToggle,
  onToggleVisible,
  weights,
  onWeightChange,
}: {
  title?: string;
  emptyMessage?: string;
  animals: Animal[];
  total: number;
  selectedIds: string[];
  search: string;
  onSearch: (value: string) => void;
  onToggle: (animalId: string) => void;
  onToggleVisible: () => void;
  weights?: Record<string, string>;
  onWeightChange?: (animalId: string, value: string) => void;
}) {
  const translate = useT();
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="min-w-0 text-sm font-semibold sm:text-base">
          {translate(title)} ({selectedIds.length} <T text="seleccionados)" />
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {total} <T text="activos" />
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0"
            onClick={() => onToggleVisible()}
          >
            <T text="Seleccionar visibles" />
          </Button>
        </div>
      </div>
      <input
        value={search}
        onChange={(event) => onSearch(event.target.value)}
        className="h-10 w-full rounded-md border bg-background px-3 text-xs sm:h-11 sm:text-sm md:text-base"
        placeholder={translate("Buscar por nombre o tag...")}
        aria-label={translate("Buscar animales por nombre o tag")}
      />
      <div className="max-h-64 overflow-y-auto rounded-md border">
        {animals.length === 0 ? (
          <p className="p-5 text-center text-sm text-muted-foreground">
            {translate(emptyMessage)}
          </p>
        ) : (
          animals.map((animal) => (
            <label
              key={animal.id}
              className="flex min-h-14 items-center gap-3 border-b px-3 py-2 last:border-b-0 hover:bg-muted/30"
            >
              <input
                type="checkbox"
                checked={selectedIds.includes(animal.id)}
                onChange={() => onToggle(animal.id)}
                className="h-4 w-4 accent-primary"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{animal.tag}</span>
                {animal.name && (
                  <span className="block truncate text-xs text-muted-foreground">
                    {animal.name}
                  </span>
                )}
              </span>
              {weights && onWeightChange && selectedIds.includes(animal.id) && (
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  required
                  aria-label={translate(
                    `Peso de ${animal.tag} en kilogramos`,
                  )}
                  value={weights[animal.id] ?? ""}
                  onChange={(event) =>
                    onWeightChange(animal.id, event.target.value)
                  }
                  className="h-9 w-24 rounded-md border bg-background px-2 text-right text-sm sm:w-32"
                  placeholder={translate("0 kg")}
                />
              )}
            </label>
          ))
        )}
      </div>
    </section>
  );
}
