"use client";

import {
  Activity as ActivityIcon,
  ArrowLeft,
  CalendarDays,
  Check,
  ClipboardList,
  Dna,
  FileSpreadsheet,
  HeartPulse,
  Plus,
  Scale,
  Syringe,
  Upload,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/features/auth/hooks/useAuth";
import type { Animal } from "@/features/herd/types";
import { listAnimalsRequest } from "@/features/herd/api";
import { ApiError } from "@/lib/api/client";
import type { ActivityCategory } from "../api";
import {
  createArtificialInseminationRequest,
  createVaccineRequest,
  createVaccinationRequest,
  createWeightingRequest,
  downloadWeightingTemplateRequest,
  importWeightingsRequest,
  listVaccinesRequest,
  type ImportReport,
  type VaccineOption,
} from "../records-api";

interface ActivityRegistrationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void | Promise<void>;
  onSelectTask: (category: ActivityCategory) => void;
}

type Stage =
  "categories" | "reproductive" | "insemination" | "vaccination" | "weighting";
type WeightingMode = "manual" | "bulk";

const taskCategories: {
  title: string;
  description: string;
  category: ActivityCategory;
  icon: typeof ActivityIcon;
  color: string;
}[] = [
  {
    title: "Actividad General",
    description: "Otras actividades de manejo",
    category: "GENERAL",
    icon: ActivityIcon,
    color: "text-primary bg-primary/10",
  },
  {
    title: "Parto",
    description: "Registrar seguimiento de partos",
    category: "CALVING",
    icon: ClipboardList,
    color: "text-amber-600 bg-amber-500/10",
  },
];

export function ActivityRegistrationDialog({
  open,
  onOpenChange,
  onSuccess,
  onSelectTask,
}: ActivityRegistrationDialogProps) {
  const { token } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<Stage>("categories");
  const [mode, setMode] = useState<WeightingMode>("manual");
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [vaccines, setVaccines] = useState<VaccineOption[]>([]);
  const [selectedAnimalIds, setSelectedAnimalIds] = useState<string[]>([]);
  const [weights, setWeights] = useState<Record<string, string>>({});
  const [selectedVaccineId, setSelectedVaccineId] = useState("");
  const [fatherId, setFatherId] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [doseAmount, setDoseAmount] = useState("");
  const [observation, setObservation] = useState("");
  const [search, setSearch] = useState("");
  const [showVaccineForm, setShowVaccineForm] = useState(false);
  const [customVaccine, setCustomVaccine] = useState({
    name: "",
    lot: "",
    dose: "",
    administrationRoute: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importReport, setImportReport] = useState<ImportReport | null>(null);

  useEffect(() => {
    if (!open || !token) return;
    const authToken = token;
    let cancelled = false;
    async function loadOptions() {
      setIsLoading(true);
      setError(null);
      try {
        const [animalPages, vaccineOptions] = await Promise.all([
          (async () => {
            const all: Animal[] = [];
            let page = 1;
            let total = 0;
            do {
              const response = await listAnimalsRequest(authToken, {
                page,
                limit: 100,
                status: "ACTIVE",
              });
              all.push(...response.items);
              total = response.total;
              page++;
            } while (all.length < total);
            return all;
          })(),
          listVaccinesRequest(authToken),
        ]);
        if (!cancelled) {
          setAnimals(animalPages);
          setVaccines(vaccineOptions);
          setSelectedVaccineId(
            (current) => current || vaccineOptions[0]?.id || "",
          );
        }
      } catch (err) {
        if (!cancelled)
          setError(
            err instanceof ApiError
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
  }, [open, token]);

  const visibleAnimals = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return animals;
    return animals.filter((animal) =>
      `${animal.tag} ${animal.name ?? ""}`.toLocaleLowerCase().includes(query),
    );
  }, [animals, search]);

  function resetAndClose(nextOpen: boolean) {
    if (!nextOpen) {
      setStage("categories");
      setMode("manual");
      setSelectedAnimalIds([]);
      setFatherId("");
      setWeights({});
      setObservation("");
      setSearch("");
      setError(null);
      setImportReport(null);
      setShowVaccineForm(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
    onOpenChange(nextOpen);
  }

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

  async function handleCreateVaccine() {
    if (!token) return;
    if (!customVaccine.name.trim()) {
      setError("El nombre de la vacuna es obligatorio.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const vaccine = await createVaccineRequest(token, {
        name: customVaccine.name,
        lot: customVaccine.lot || null,
        dose: customVaccine.dose || null,
        administrationRoute: customVaccine.administrationRoute || null,
        description: null,
      });
      setVaccines((current) =>
        [...current, vaccine].sort((left, right) =>
          left.name.localeCompare(right.name),
        ),
      );
      setSelectedVaccineId(vaccine.id);
      setCustomVaccine({
        name: "",
        lot: "",
        dose: "",
        administrationRoute: "",
      });
      setShowVaccineForm(false);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "No se pudo guardar la vacuna.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleVaccinationSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (!token || !selectedVaccineId || selectedAnimalIds.length === 0) {
      setError("Selecciona una vacuna y al menos un animal.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      await createVaccinationRequest(token, {
        animalIds: selectedAnimalIds,
        vaccineId: selectedVaccineId,
        date,
        doseAmount: doseAmount ? Number(doseAmount) : undefined,
        observation: observation || undefined,
      });
      await onSuccess();
      resetAndClose(false);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo registrar la vacunación.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleWeightingSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (!token) return;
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
      await createWeightingRequest(token, {
        date,
        observation: observation || undefined,
        records,
      });
      await onSuccess();
      resetAndClose(false);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo registrar el pesaje.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleTemplateDownload() {
    if (!token) return;
    setIsDownloading(true);
    setError(null);
    try {
      await downloadWeightingTemplateRequest(token);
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
    if (!token) return;
    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      setError("Selecciona un archivo Excel o CSV para continuar.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    setImportReport(null);
    try {
      const report = await importWeightingsRequest(token, file);
      setImportReport(report);
      if (report.successCount) await onSuccess();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo procesar el archivo.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function chooseTask(category: ActivityCategory) {
    resetAndClose(false);
    onSelectTask(category);
  }

  async function handleInseminationSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (!token || !fatherId || selectedAnimalIds.length === 0) {
      setError("Selecciona un toro y al menos una hembra.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      await createArtificialInseminationRequest(token, {
        fatherId,
        motherIds: selectedAnimalIds,
        date,
        observation: observation || undefined,
      });
      await onSuccess();
      resetAndClose(false);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo registrar la inseminación.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={resetAndClose}>
      <DialogPopup className="max-h-[90vh] max-w-3xl overflow-y-auto p-0">
        <div className="sticky top-0 z-10 flex items-start gap-3 border-b bg-background px-6 py-5 pr-14">
          {stage !== "categories" && (
            <button
              type="button"
              onClick={() => {
                setStage("categories");
                setError(null);
              }}
              className="mt-0.5 rounded-md p-1 text-muted-foreground hover:bg-muted"
              aria-label="Volver a categorías"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div>
            <DialogTitle>
              {stage === "categories"
                ? "Registrar nueva actividad"
                : stage === "vaccination"
                  ? "Registrar Vacunación"
                  : stage === "reproductive"
                    ? "Actividades Reproductivas"
                    : stage === "insemination"
                      ? "Inseminación Artificial"
                      : mode === "manual"
                        ? "Registrar Pesaje"
                        : "Carga masiva de Pesajes"}
            </DialogTitle>
            <DialogDescription>
              {stage === "categories"
                ? "Selecciona el tipo de registro que deseas realizar."
                : stage === "vaccination"
                  ? "Registra la aplicación de vacunas a tus animales."
                  : stage === "reproductive"
                    ? "Selecciona el registro reproductivo que deseas realizar."
                    : stage === "insemination"
                      ? "Registra el servicio y las hembras inseminadas."
                      : mode === "manual"
                        ? "Registra el peso de uno o varios animales."
                        : "Importa varios pesajes desde Excel o CSV."}
            </DialogDescription>
          </div>
        </div>

        <div className="space-y-5 p-6">
          {stage === "categories" && (
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  title: "Vacunación",
                  description: "Registrar aplicación de vacunas",
                  icon: Syringe,
                  color: "text-red-600 bg-red-500/10",
                  action: () => setStage("vaccination"),
                },
                {
                  title: "Pesaje",
                  description: "Registrar peso de animales",
                  icon: Scale,
                  color: "text-blue-600 bg-blue-500/10",
                  action: () => setStage("weighting"),
                },
                {
                  title: "Actividades Reproductivas",
                  description: "Inseminación, partos y tactos",
                  icon: HeartPulse,
                  color: "text-pink-600 bg-pink-500/10",
                  action: () => setStage("reproductive"),
                },
                ...taskCategories.map((task) => ({
                  ...task,
                  action: () => chooseTask(task.category),
                })),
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
                      <span className="block font-semibold">{item.title}</span>
                      <span className="mt-0.5 block text-sm text-muted-foreground">
                        {item.description}
                      </span>
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => chooseTask("GENERAL")}
                className="flex min-h-24 items-center gap-4 rounded-lg border bg-card p-4 text-left transition-colors hover:border-primary/50 hover:bg-muted/30"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-600">
                  <Plus className="h-5 w-5" />
                </span>
                <span>
                  <span className="block font-semibold">Tarea</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">
                    Crear y asignar tareas del equipo
                  </span>
                </span>
              </button>
            </div>
          )}

          {stage !== "categories" && (
            <>
              {isLoading && (
                <p className="text-sm text-muted-foreground">
                  Cargando animales y vacunas...
                </p>
              )}
              {error && (
                <p
                  role="alert"
                  className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
                >
                  {error}
                </p>
              )}
            </>
          )}

          {stage === "reproductive" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setStage("insemination");
                  setSelectedAnimalIds([]);
                  setError(null);
                }}
                className="flex min-h-24 items-center gap-4 rounded-lg border bg-card p-4 text-left transition-colors hover:border-primary/50 hover:bg-muted/30"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-pink-500/10 text-pink-600">
                  <HeartPulse className="h-5 w-5" />
                </span>
                <span>
                  <span className="block font-semibold">
                    Inseminación Artificial
                  </span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">
                    Registrar servicio de IA
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => chooseTask("PREGNANCY_CHECK")}
                className="flex min-h-24 items-center gap-4 rounded-lg border bg-card p-4 text-left transition-colors hover:border-primary/50 hover:bg-muted/30"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-violet-500/10 text-violet-600">
                  <ClipboardList className="h-5 w-5" />
                </span>
                <span>
                  <span className="block font-semibold">Tacto/Detección</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">
                    Registrar control reproductivo
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => chooseTask("CALVING")}
                className="flex min-h-24 items-center gap-4 rounded-lg border bg-card p-4 text-left transition-colors hover:border-primary/50 hover:bg-muted/30"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-amber-500/10 text-amber-600">
                  <ClipboardList className="h-5 w-5" />
                </span>
                <span>
                  <span className="block font-semibold">
                    Registro de Partos
                  </span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">
                    Crear actividad de parto
                  </span>
                </span>
              </button>
            </div>
          )}

          {stage === "insemination" && (
            <form onSubmit={handleInseminationSubmit} className="space-y-5">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="text-sm font-medium">
                  Fecha de Servicio <span className="text-destructive">*</span>
                  <input
                    required
                    type="date"
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-md border bg-background px-3 font-normal"
                  />
                </label>
                <label className="text-sm font-medium">
                  Nombre del Toro <span className="text-destructive">*</span>
                  <select
                    required
                    value={fatherId}
                    onChange={(event) => setFatherId(event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-md border bg-background px-3 font-normal"
                  >
                    <option value="">Seleccionar toro</option>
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
                    Solo aparecen toros activos registrados en la granja.
                  </span>
                </label>
              </div>
              {fatherId && (
                <div className="rounded-md bg-muted/40 p-4">
                  <p className="text-sm font-medium">Datos del toro</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {animals.find((animal) => animal.id === fatherId)?.tag}
                    {animals.find((animal) => animal.id === fatherId)?.breed
                      ? ` · ${animals.find((animal) => animal.id === fatherId)?.breed?.replaceAll("_", " ")}`
                      : " · Sin raza registrada"}
                  </p>
                </div>
              )}
              <label className="block text-sm font-medium">
                Observaciones
                <textarea
                  value={observation}
                  onChange={(event) => setObservation(event.target.value)}
                  className="mt-1.5 min-h-24 w-full rounded-md border bg-background p-3 font-normal"
                  placeholder="Observaciones del servicio..."
                />
              </label>
              <AnimalPicker
                title="Hembras elegibles"
                animals={visibleAnimals.filter(
                  (animal) => animal.gender === "FEMALE",
                )}
                total={
                  animals.filter((animal) => animal.gender === "FEMALE").length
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
              <div className="rounded-md border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">
                Fecha probable de parto: {" "}
                {date ? formatExpectedDueDate(date) : "Selecciona la fecha de servicio"}
              </div>
              <div className="flex justify-end gap-2 border-t pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => resetAndClose(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting || isLoading || !animals.length}
                >
                  <Dna className="h-4 w-4" />
                  {isSubmitting ? "Registrando..." : "Registrar Inseminación"}
                </Button>
              </div>
            </form>
          )}

          {stage === "vaccination" && (
            <form onSubmit={handleVaccinationSubmit} className="space-y-5">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="space-y-1.5 text-sm font-medium">
                  Vacuna <span className="text-destructive">*</span>
                  <span className="flex gap-2">
                    <select
                      required
                      value={selectedVaccineId}
                      onChange={(event) =>
                        setSelectedVaccineId(event.target.value)
                      }
                      className="h-11 min-w-0 flex-1 rounded-md border bg-background px-3 font-normal"
                    >
                      <option value="">Seleccionar vacuna</option>
                      {vaccines.map((vaccine) => (
                        <option key={vaccine.id} value={vaccine.id}>
                          {vaccine.name}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      title="Agregar vacuna personalizada"
                      onClick={() => setShowVaccineForm((current) => !current)}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </span>
                  <span className="block text-xs font-normal text-muted-foreground">
                    Vacunas configuradas para tu granja.
                  </span>
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  Fecha de Vacunación{" "}
                  <span className="text-destructive">*</span>
                  <span className="relative block">
                    <CalendarDays className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <input
                      required
                      type="date"
                      value={date}
                      onChange={(event) => setDate(event.target.value)}
                      className="h-11 w-full rounded-md border bg-background pl-10 pr-3 font-normal"
                    />
                  </span>
                </label>
              </div>
              {showVaccineForm && (
                <div className="grid gap-3 rounded-md border bg-muted/20 p-4 sm:grid-cols-2">
                  <label className="text-sm font-medium">
                    Nombre *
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
                    />
                  </label>
                  <label className="text-sm font-medium">
                    Lote
                    <input
                      value={customVaccine.lot}
                      onChange={(event) =>
                        setCustomVaccine({
                          ...customVaccine,
                          lot: event.target.value,
                        })
                      }
                      className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                      placeholder="Número de lote"
                    />
                  </label>
                  <label className="text-sm font-medium">
                    Dosis
                    <input
                      value={customVaccine.dose}
                      onChange={(event) =>
                        setCustomVaccine({
                          ...customVaccine,
                          dose: event.target.value,
                        })
                      }
                      className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                      placeholder="1 dosis"
                    />
                  </label>
                  <label className="text-sm font-medium">
                    Vía de administración
                    <input
                      value={customVaccine.administrationRoute}
                      onChange={(event) =>
                        setCustomVaccine({
                          ...customVaccine,
                          administrationRoute: event.target.value,
                        })
                      }
                      className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                      placeholder="Intramuscular"
                    />
                  </label>
                  <div className="flex justify-end gap-2 sm:col-span-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setShowVaccineForm(false)}
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="button"
                      disabled={isSubmitting || !customVaccine.name.trim()}
                      onClick={() => void handleCreateVaccine()}
                    >
                      Guardar vacuna
                    </Button>
                  </div>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="text-sm font-medium">
                  Dosis aplicada
                  <input
                    type="number"
                    min="0.001"
                    step="0.001"
                    value={doseAmount}
                    onChange={(event) => setDoseAmount(event.target.value)}
                    className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                    placeholder="Cantidad"
                  />
                </label>
                <label className="text-sm font-medium">
                  Lote
                  <input
                    readOnly
                    value={
                      vaccines.find(
                        (vaccine) => vaccine.id === selectedVaccineId,
                      )?.lot ?? ""
                    }
                    className="mt-1.5 h-10 w-full rounded-md border bg-muted/50 px-3 font-normal"
                    placeholder="Sin lote"
                  />
                </label>
                <label className="text-sm font-medium">
                  Vía de Administración
                  <input
                    readOnly
                    value={
                      vaccines.find(
                        (vaccine) => vaccine.id === selectedVaccineId,
                      )?.administrationRoute ?? ""
                    }
                    className="mt-1.5 h-10 w-full rounded-md border bg-muted/50 px-3 font-normal"
                    placeholder="Según vacuna"
                  />
                </label>
              </div>
              <label className="block text-sm font-medium">
                Observaciones
                <textarea
                  value={observation}
                  onChange={(event) => setObservation(event.target.value)}
                  className="mt-1.5 min-h-24 w-full rounded-md border bg-background p-3 font-normal"
                  placeholder="Observaciones adicionales..."
                />
              </label>
              <AnimalPicker
                animals={visibleAnimals}
                total={animals.length}
                selectedIds={selectedAnimalIds}
                search={search}
                onSearch={setSearch}
                onToggle={toggleAnimal}
                onToggleVisible={toggleVisibleAnimals}
              />
              <div className="flex justify-end gap-2 border-t pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => resetAndClose(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting || isLoading || !animals.length}
                >
                  <Syringe className="h-4 w-4" />
                  {isSubmitting ? "Registrando..." : "Registrar Vacunación"}
                </Button>
              </div>
            </form>
          )}

          {stage === "weighting" && (
            <>
              <div className="inline-flex rounded-md border bg-muted/40 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("manual");
                    setError(null);
                  }}
                  className={`rounded-sm px-3 py-2 text-sm ${mode === "manual" ? "bg-background font-medium shadow-sm" : "text-muted-foreground"}`}
                >
                  Carga Manual
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("bulk");
                    setError(null);
                  }}
                  className={`rounded-sm px-3 py-2 text-sm ${mode === "bulk" ? "bg-background font-medium shadow-sm" : "text-muted-foreground"}`}
                >
                  Carga Masiva
                </button>
              </div>
              {mode === "manual" ? (
                <form onSubmit={handleWeightingSubmit} className="space-y-5">
                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="text-sm font-medium">
                      Fecha de Pesaje{" "}
                      <span className="text-destructive">*</span>
                      <input
                        required
                        type="date"
                        value={date}
                        onChange={(event) => setDate(event.target.value)}
                        className="mt-1.5 h-11 w-full rounded-md border bg-background px-3 font-normal"
                      />
                    </label>
                    <label className="text-sm font-medium">
                      Observaciones
                      <textarea
                        value={observation}
                        onChange={(event) => setObservation(event.target.value)}
                        className="mt-1.5 min-h-11 w-full rounded-md border bg-background px-3 py-2 font-normal"
                        placeholder="Observaciones del pesaje..."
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
                  <div className="flex justify-end gap-2 border-t pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => resetAndClose(false)}
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="submit"
                      disabled={isSubmitting || isLoading || !animals.length}
                    >
                      <Scale className="h-4 w-4" />
                      {isSubmitting ? "Registrando..." : "Registrar Pesaje"}
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="space-y-5">
                  <div className="rounded-md border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-semibold">Seleccionar archivo</h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Sube un archivo Excel (.xlsx) o CSV con los datos de
                          pesaje.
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
                          ? "Descargando..."
                          : "Descargar plantilla"}
                      </Button>
                    </div>
                    <div className="mt-4 flex min-h-40 flex-col items-center justify-center gap-3 rounded-md border border-dashed bg-muted/20 p-4 text-center">
                      <Upload className="h-7 w-7 text-muted-foreground" />
                      <label className="text-sm text-muted-foreground">
                        Arrastra tu archivo aquí o selecciónalo
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".xlsx,.csv"
                          className="mt-2 block max-w-full text-sm file:mr-3 file:rounded-md file:border file:border-border file:bg-background file:px-3 file:py-1.5"
                        />
                      </label>
                    </div>
                  </div>
                  <div className="rounded-md bg-muted/40 p-4 text-sm">
                    <p className="font-medium">Columnas requeridas</p>
                    <p className="mt-2 text-muted-foreground">
                      Identificación del animal y Peso (kg). Fecha y
                      observaciones son opcionales.
                    </p>
                  </div>
                  {importReport && (
                    <div className="space-y-2 rounded-md border p-4 text-sm">
                      <p className="flex items-center gap-2 font-medium">
                        <Check className="h-4 w-4 text-primary" />
                        {importReport.successCount} de {importReport.totalRows}{" "}
                        pesajes registrados
                      </p>
                      {importReport.errors.length > 0 && (
                        <>
                          <p className="font-medium text-destructive">
                            {importReport.errorCount} fila(s) con errores:
                          </p>
                          <ul className="max-h-36 space-y-1 overflow-y-auto text-muted-foreground">
                            {importReport.errors.map((rowError) => (
                              <li key={rowError.row}>
                                Fila {rowError.row}: {rowError.reason}
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                    </div>
                  )}
                  <div className="flex justify-end gap-2 border-t pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => resetAndClose(false)}
                    >
                      Cerrar
                    </Button>
                    <Button
                      type="button"
                      disabled={isSubmitting || isLoading}
                      onClick={handleBulkUpload}
                    >
                      <Upload className="h-4 w-4" />
                      {isSubmitting ? "Procesando..." : "Subir archivo"}
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </DialogPopup>
    </Dialog>
  );
}

function formatExpectedDueDate(date: string) {
  const dueDate = new Date(`${date}T12:00:00`);
  dueDate.setDate(dueDate.getDate() + 283);
  return dueDate.toLocaleDateString("es", { dateStyle: "long" });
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
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">
          {title} ({selectedIds.length} seleccionados)
        </h3>
        <span className="text-xs text-muted-foreground">{total} activos</span>
      </div>
      <div className="flex gap-2">
        <input
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          className="h-10 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm"
          placeholder="Buscar por nombre o caravana..."
          aria-label="Buscar animales"
        />
        <Button type="button" variant="outline" onClick={onToggleVisible}>
          Seleccionar visibles
        </Button>
      </div>
      <div className="max-h-64 overflow-y-auto rounded-md border">
        {animals.length === 0 ? (
          <p className="p-5 text-center text-sm text-muted-foreground">
            {emptyMessage}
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
                  min="0.001"
                  step="0.1"
                  required
                  aria-label={`Peso de ${animal.tag} en kilogramos`}
                  value={weights[animal.id] ?? ""}
                  onChange={(event) =>
                    onWeightChange(animal.id, event.target.value)
                  }
                  className="h-9 w-32 rounded-md border bg-background px-2 text-right text-sm"
                  placeholder="0 kg"
                />
              )}
            </label>
          ))
        )}
      </div>
    </section>
  );
}
