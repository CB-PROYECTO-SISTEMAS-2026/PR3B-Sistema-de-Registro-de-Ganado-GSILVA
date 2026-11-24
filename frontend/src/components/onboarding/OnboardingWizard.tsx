"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { PowerSyncContext } from "@powersync/react";
import type { ColumnDef } from "@tanstack/react-table";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Beef,
  Check,
  CheckCircle2,
  CloudUpload,
  Download,
  FileSpreadsheet,
  Loader2,
  Plus,
  Syringe,
  Upload,
  Warehouse,
} from "lucide-react";
import { useContext, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { DataTable } from "@/components/data-table/DataTable";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LanguageSwitcher } from "@/i18n/LanguageSwitcher";
import { farmIdOf } from "@/features/auth/farm";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { usePlanLimits } from "@/features/billing/hooks/usePlanLimits";
import { ApiError } from "@/lib/api/client";
import { createCorralRequest } from "@/features/corrals/api";
import { useCorrals } from "@/features/corrals/hooks/useCorrals";
import type { Corral } from "@/features/corrals/types";
import {
  animalSummaryRequest,
  createAnimalRequest,
  downloadAnimalImportTemplateRequest,
  importAnimalsRequest,
} from "@/features/herd/api";
import { insertAnimal, isTagTaken, listAnimals } from "@/features/herd/db";
import {
  downloadLocalAnimalTemplate,
  importAnimalsLocally,
} from "@/features/herd/excel";
import type {
  AnimalBreed,
  AnimalCategory,
  AnimalColor,
  AnimalGender,
  CreateAnimalPayload,
  ImportReport,
} from "@/features/herd/types";

const FEMALE_NAMES = [
  "Lucero",
  "Estrella",
  "Mariposa",
  "Canela",
  "Paloma",
  "Morena",
  "Bonita",
  "Princesa",
  "Duquesa",
  "Margarita",
  "Rosa",
  "Blanca",
  "Fortuna",
  "Esperanza",
  "Luna",
  "Perla",
  "Reina",
  "Aurora",
  "Flor",
  "Victoria",
] as const;

const MALE_NAMES = [
  "Relámpago",
  "Sultán",
  "Titán",
  "Centauro",
  "Capitán",
  "Trueno",
  "Duque",
  "Faraón",
  "Hércules",
  "Valiente",
  "Emperador",
  "Bravo",
  "Tornado",
  "Cacique",
  "Apolo",
  "Zeus",
  "Rey",
  "Coloso",
  "Pampa",
  "Caudillo",
] as const;

const FEMALE_CATEGORIES: AnimalCategory[] = ["VACA", "VAQUILLONA", "TERNERA"];
const MALE_CATEGORIES: AnimalCategory[] = ["TORO", "NOVILLO", "TERNERO"];

const BREED_POOL: AnimalBreed[] = [
  "HOLSTEIN",
  "JERSEY",
  "PARDO_SUIZO",
  "GYR",
  "ANGUS",
  "HEREFORD",
  "BRAHMAN",
  "NELORE",
  "CHAROLAIS",
  "LIMOUSIN",
  "SIMMENTAL",
  "CRIOLLO",
  "SANTA_GERTRUDIS",
  "BRANGUS",
  "SIMBRAH",
];

const COLOR_POOL: AnimalColor[] = [
  "NEGRO",
  "COLORADO",
  "NEGRO_HOMOCIGOTA",
  "COLORADO_HOMOCIGOTA",
  "BAYO",
  "BLANCO",
  "OVERO",
  "GATEADO",
];

const INITIAL_OBSERVATIONS = [
  "Ingreso inicial de la granja, buen estado corporal.",
  "Control sanitario inicial completo.",
  "Ejemplar registrado en lote fundador.",
  "Sin observaciones clínicas al ingreso.",
  "Revisado y verificado en inventario inicial.",
] as const;

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)]!;
}

function randomBirthDateForCategory(category: AnimalCategory): string {
  const now = new Date();
  let minDays = 60;
  let maxDays = 330;

  if (category === "VAQUILLONA" || category === "NOVILLO") {
    minDays = 365;
    maxDays = 730;
  } else if (category === "VACA" || category === "TORO") {
    minDays = 760;
    maxDays = 2190;
  }

  const daysAgo =
    minDays + Math.floor(Math.random() * (maxDays - minDays + 1));
  const birth = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000);
  return birth.toISOString().slice(0, 10);
}

function buildRandomAnimalProfile(tag: string): CreateAnimalPayload & {
  name: string;
  gender: AnimalGender;
  category: AnimalCategory;
  breed: AnimalBreed;
  color: AnimalColor;
  birthDate: string;
  observation: string;
  status: "ACTIVE";
} {
  const gender: AnimalGender = Math.random() < 0.7 ? "FEMALE" : "MALE";
  const name =
    gender === "FEMALE" ? pickRandom(FEMALE_NAMES) : pickRandom(MALE_NAMES);
  const category =
    gender === "FEMALE"
      ? pickRandom(FEMALE_CATEGORIES)
      : pickRandom(MALE_CATEGORIES);
  const breed = pickRandom(BREED_POOL);
  const color = pickRandom(COLOR_POOL);
  const birthDate = randomBirthDateForCategory(category);
  const observation = pickRandom(INITIAL_OBSERVATIONS);

  return {
    tag,
    name,
    gender,
    category,
    breed,
    color,
    birthDate,
    observation,
    status: "ACTIVE",
  };
}

const VACCINE_BACKEND_KEYS: Record<string, string> = {
  brucelosis: "BRUCELOSIS",
  "fiebre-aftosa": "FIEBRE_AFTOSA",
  carbunco: "CARBUNCO",
  "ibr-dvb": "IBR_DVB",
  leptospirosis: "LEPTOSPIROSIS",
  clostridiosis: "CLOSTRIDIOSIS",
};

type OnboardingStep = 1 | 2 | 3 | 4 | 5;
type RegistrationMethod = "auto" | "excel";

type VaccineOption = {
  id: string;
  name: string;
  description: string;
  defaultEnabled: boolean;
};

const STEP_LABELS = [
  "Bienvenida",
  "Animales",
  "Corrales",
  "Vacunas",
  "Finalización",
] as const;

const VACCINE_OPTIONS: VaccineOption[] = [
  {
    id: "brucelosis",
    name: "Brucelosis",
    description: "Prevención de abortos infecciosos",
    defaultEnabled: true,
  },
  {
    id: "fiebre-aftosa",
    name: "Fiebre Aftosa",
    description: "Altamente contagiosa, control oficial",
    defaultEnabled: true,
  },
  {
    id: "carbunco",
    name: "Carbunco (Ántrax)",
    description: "Enfermedad bacteriana aguda",
    defaultEnabled: false,
  },
  {
    id: "ibr-dvb",
    name: "IBR / DVB",
    description: "Rinotraqueitis y diarrea viral bovina",
    defaultEnabled: true,
  },
  {
    id: "leptospirosis",
    name: "Leptospirosis",
    description: "Control de infección reproductiva",
    defaultEnabled: false,
  },
  {
    id: "clostridiosis",
    name: "Clostridiosis",
    description: "Prevención de mancha y gangrena",
    defaultEnabled: true,
  },
];

const WELCOME_ITEMS = [
  {
    icon: BadgeCheck,
    title: "Registrar animales",
    description:
      "Carga de forma manual o importa masivamente tu inventario actual.",
  },
  {
    icon: Warehouse,
    title: "Crear corrales",
    description: "Define las áreas y parcelas disponibles en tu rancho.",
  },
  {
    icon: Syringe,
    title: "Configurar vacunas",
    description: "Mantén el control sanitario y de inoculación al día.",
  },
  {
    icon: CheckCircle2,
    title: "Listo para usar",
    description:
      "Visualiza métricas claras de rendimiento desde el primer día.",
  },
] as const;

interface OnboardingWizardProps {
  initialStep: OnboardingStep;
}

export function OnboardingWizard({ initialStep }: OnboardingWizardProps) {
  const translate = useT();
  const router = useRouter();
  const db = useContext(PowerSyncContext);
  const { user, token, isLoading, updateUserVaccines } = useAuth();
  const { check: checkLimit } = usePlanLimits();
  const { list, isLoading: isCorralsLoading, error, refresh } = useCorrals();
  const [currentStep, setCurrentStep] = useState<OnboardingStep>(initialStep);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [nombre, setNombre] = useState("");
  const [capacidadMaxima, setCapacidadMaxima] = useState("");
  const [hectareas, setHectareas] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registrationMethod, setRegistrationMethod] =
    useState<RegistrationMethod>("auto");
  const [rangeFrom, setRangeFrom] = useState("1");
  const [rangeTo, setRangeTo] = useState("10");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [isGeneratingAnimals, setIsGeneratingAnimals] = useState(false);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);
  const [isImportingAnimals, setIsImportingAnimals] = useState(false);
  const [animalError, setAnimalError] = useState<string | null>(null);
  const [animalNotice, setAnimalNotice] = useState<string | null>(null);
  const [importReport, setImportReport] = useState<ImportReport | null>(null);
  const [registeredAnimalsCount, setRegisteredAnimalsCount] = useState(0);
  const [selectedVaccines, setSelectedVaccines] = useState<
    Record<string, boolean>
  >(() =>
    Object.fromEntries(
      VACCINE_OPTIONS.map((vaccine) => [vaccine.id, vaccine.defaultEnabled]),
    ),
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    async function loadAnimalCount() {
      if (!user) return;
      if (token) {
        try {
          const summary = await animalSummaryRequest(token);
          if (active) {
            setRegisteredAnimalsCount(
              summary.active + summary.sold + summary.dead,
            );
          }
          return;
        } catch {
          // Fall back to local PowerSync count if offline
        }
      }
      if (db) {
        try {
          const rows = await listAnimals(db);
          const farmId = farmIdOf(user);
          const count = rows.filter(
            (item) => item.userId === farmId && item.status !== "INACTIVE",
          ).length;
          if (active) setRegisteredAnimalsCount(count);
        } catch {
          // Ignore
        }
      }
    }
    void loadAnimalCount();
    return () => {
      active = false;
    };
  }, [db, token, user]);

  useEffect(() => {
    const currentValues = user?.appliedVaccines ?? [];
    setSelectedVaccines(
      VACCINE_OPTIONS.reduce<Record<string, boolean>>(
        (accumulator, vaccine) => {
          const backendKey = VACCINE_BACKEND_KEYS[vaccine.id];
          accumulator[vaccine.id] = currentValues.includes(backendKey)
            ? true
            : currentValues.length === 0 && vaccine.defaultEnabled;
          return accumulator;
        },
        {},
      ),
    );
  }, [user?.appliedVaccines]);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
    }
  }, [isLoading, router, user]);

  useEffect(() => {
    setCurrentStep(initialStep);
  }, [initialStep]);

  const columns = useMemo<ColumnDef<Corral>[]>(
    () => [
      {
        header: "Nombre del Corral",
        accessorKey: "name",
        cell: ({ getValue }) => (
          <span className="font-medium">{getValue<string>()}</span>
        ),
      },
      {
        header: "Tamaño",
        accessorKey: "size",
        cell: ({ getValue }) => (
          <span className="text-muted-foreground">
            {getValue<number>()}
            <T text="ha" />
          </span>
        ),
      },
      {
        header: "Capacidad Máxima",
        accessorKey: "capacity",
        cell: ({ getValue }) => (
          <span className="text-muted-foreground">
            {getValue<number>()}
            <T text="cabezas" />
          </span>
        ),
      },
    ],
    [],
  );

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    if (!token) return;

    setIsSubmitting(true);
    try {
      await createCorralRequest(token, {
        name: nombre,
        size: Number(hectareas),
        capacity: Number(capacidadMaxima),
      });
      setNombre("");
      setHectareas("");
      setCapacidadMaxima("");
      setIsCreateOpen(false);
      refresh();
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "No se pudo crear el corral",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const totalCorrals = list?.total ?? 0;
  const totalCapacity = list?.items.reduce(
    (sum, corral) => sum + corral.capacity,
    0,
  );
  const generatedCount =
    Number.isFinite(Number(rangeFrom)) && Number.isFinite(Number(rangeTo))
      ? Math.max(0, Number(rangeTo) - Number(rangeFrom) + 1)
      : 0;
  const selectedVaccinesCount =
    Object.values(selectedVaccines).filter(Boolean).length;

  async function refreshAnimalCount() {
    if (!user) return;
    if (token) {
      try {
        const summary = await animalSummaryRequest(token);
        setRegisteredAnimalsCount(
          summary.active + summary.sold + summary.dead,
        );
        return;
      } catch {
        // Fall back to local PowerSync count
      }
    }
    if (db) {
      try {
        const rows = await listAnimals(db);
        const farmId = farmIdOf(user);
        setRegisteredAnimalsCount(
          rows.filter(
            (item) => item.userId === farmId && item.status !== "INACTIVE",
          ).length,
        );
      } catch {
        // Ignore
      }
    }
  }

  async function handleGenerateAnimals(): Promise<boolean> {
    if (!user) return false;
    setAnimalError(null);
    setAnimalNotice(null);
    setImportReport(null);

    const from = Number(rangeFrom);
    const to = Number(rangeTo);
    if (
      !Number.isInteger(from) ||
      !Number.isInteger(to) ||
      from < 1 ||
      to < from
    ) {
      setAnimalError("Ingrese un rango válido (Desde debe ser mayor o igual a 1 y menor o igual a Hasta).");
      return false;
    }

    const count = to - from + 1;
    if (count > 500) {
      setAnimalError("Puedes generar hasta 500 animales a la vez.");
      return false;
    }

    setIsGeneratingAnimals(true);
    try {
      const planLimit = await checkLimit("animals", count);
      if (!planLimit.allowed) {
        setAnimalError(
          planLimit.message ??
            "Superaste el límite de animales de tu plan actual.",
        );
        return false;
      }

      const farmId = farmIdOf(user);
      const now = new Date().toISOString();
      let createdCount = 0;

      for (let index = from; index <= to; index++) {
        const tag = `AR-${String(index).padStart(3, "0")}`;
        const profile = buildRandomAnimalProfile(tag);

        if (token) {
          try {
            const created = await createAnimalRequest(token, profile);
            createdCount++;
            if (db) {
              const takenLocally = await isTagTaken(db, farmId, tag);
              if (!takenLocally) {
                await insertAnimal(db, {
                  id: created.id,
                  tag: created.tag,
                  name: created.name,
                  gender: created.gender,
                  color: created.color,
                  category: created.category,
                  breed: created.breed,
                  birthDate: created.birthDate,
                  observation: created.observation,
                  status: created.status,
                  registerDate: created.registerDate ?? now,
                  updateDate: created.updateDate ?? now,
                  userId: farmId,
                  currentCorralId: created.currentCorralId,
                }).catch(() => {
                  // PowerSync sync stream may already insert this record
                });
              }
            }
            continue;
          } catch (err) {
            if (err instanceof ApiError) {
              if (err.status === 409) {
                continue;
              }
              throw err;
            }
          }
        }

        if (db) {
          const taken = await isTagTaken(db, farmId, tag);
          if (taken) continue;
          await insertAnimal(db, {
            id: crypto.randomUUID(),
            tag: profile.tag,
            name: profile.name,
            gender: profile.gender,
            color: profile.color,
            category: profile.category,
            breed: profile.breed,
            birthDate: profile.birthDate,
            observation: profile.observation,
            status: profile.status,
            registerDate: now,
            updateDate: now,
            userId: farmId,
            currentCorralId: null,
          });
          createdCount++;
        }
      }

      await refreshAnimalCount();
      if (createdCount === 0) {
        setAnimalNotice("Los aretes de ese rango ya estaban registrados.");
      } else {
        setAnimalNotice(
          `Se generaron ${createdCount} animales correctamente.`,
        );
      }
      return true;
    } catch (err) {
      setAnimalError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "No se pudieron generar los registros de animales.",
      );
      return false;
    } finally {
      setIsGeneratingAnimals(false);
    }
  }

  async function handleDownloadTemplate() {
    setAnimalError(null);
    setIsDownloadingTemplate(true);
    try {
      if (db) {
        await downloadLocalAnimalTemplate(db);
      } else if (token) {
        await downloadAnimalImportTemplateRequest(token);
      }
    } catch {
      setAnimalError("No se pudo generar la plantilla local.");
    } finally {
      setIsDownloadingTemplate(false);
    }
  }

  async function handleImportExcel(): Promise<boolean> {
    if (!user) return false;
    setAnimalError(null);
    setAnimalNotice(null);
    setImportReport(null);

    const file = selectedFile ?? fileInputRef.current?.files?.[0] ?? null;
    if (!file) {
      setAnimalError("Seleccione un archivo Excel (.xlsx) para subir.");
      return false;
    }
    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      setAnimalError("El archivo debe ser un Excel (.xlsx).");
      return false;
    }

    setIsImportingAnimals(true);
    try {
      const planLimit = await checkLimit("animals");
      if (!planLimit.allowed) {
        setAnimalError(
          planLimit.message ??
            "Superaste el límite de animales de tu plan actual.",
        );
        return false;
      }

      let result: ImportReport;
      if (token) {
        try {
          result = await importAnimalsRequest(token, file);
        } catch (err) {
          if (err instanceof ApiError) throw err;
          if (!db) throw err;
          result = await importAnimalsLocally(
            db,
            farmIdOf(user),
            file,
            planLimit,
          );
        }
      } else if (db) {
        result = await importAnimalsLocally(
          db,
          farmIdOf(user),
          file,
          planLimit,
        );
      } else {
        throw new Error("No se pudo procesar el archivo.");
      }

      setImportReport(result);
      await refreshAnimalCount();
      if (result.successCount > 0) {
        setAnimalNotice(
          `Se importaron ${result.successCount} animales correctamente.`,
        );
      }
      return result.errorCount === 0 || result.successCount > 0;
    } catch (err) {
      setAnimalError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "No se pudo procesar el archivo.",
      );
      return false;
    } finally {
      setIsImportingAnimals(false);
    }
  }

  async function handleContinueFromAnimals() {
    if (
      registrationMethod === "excel" &&
      selectedFile &&
      !importReport &&
      !animalNotice
    ) {
      const ok = await handleImportExcel();
      if (!ok) return;
    }
    setCurrentStep(3);
  }

  function toggleVaccine(vaccineId: string) {
    setSelectedVaccines((existing) => ({
      ...existing,
      [vaccineId]: !existing[vaccineId],
    }));
  }

  async function handleContinueToSummary() {
    if (!token) {
      setCurrentStep(5);
      return;
    }

    try {
      const selectedValues = VACCINE_OPTIONS.filter(
        (vaccine) => selectedVaccines[vaccine.id],
      ).map((vaccine) => VACCINE_BACKEND_KEYS[vaccine.id]);

      await updateUserVaccines(selectedValues);
      setCurrentStep(5);
    } catch (error) {
      console.error("No se pudieron guardar las vacunas", error);
      setCurrentStep(5);
    }
  }

  if (isLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background bg-[radial-gradient(circle_at_top,rgba(34,197,94,0.14),transparent_40%)] px-6 text-sm text-muted-foreground transition-colors">
        <T text="Cargando onboarding..." />
      </div>
    );
  }

  const isStepOne = currentStep === 1;
  const isStepTwo = currentStep === 2;
  const isStepThree = currentStep === 3;
  const isStepFour = currentStep === 4;
  const isStepFive = currentStep === 5;

  return (
    <div className="min-h-screen bg-background bg-[radial-gradient(circle_at_top,rgba(34,197,94,0.14),transparent_40%)] px-4 py-6 text-foreground transition-colors sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/80 bg-card/85 p-4 shadow-sm backdrop-blur">
          <div>
            <p className="text-sm font-medium text-primary">
              <T text="Paso" /> {currentStep} <T text="de 5" />
            </p>
            <h1 className="text-2xl font-semibold tracking-tight">
              {isStepOne
                ? translate("Bienvenido al Sistema de Registro de Ganado")
                : isStepTwo
                  ? translate("Registra tus animales")
                  : isStepThree
                    ? translate("Configura tus corrales")
                    : isStepFour
                      ? translate("Selecciona tus vacunas")
                      : translate("Finaliza la configuración")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {isStepOne
                ? translate(
                    "Configura tu sistema en pocos pasos para comenzar a gestionar tu ganado de manera eficiente y transparente.",
                  )
                : isStepTwo
                  ? translate(
                      "Elige el método que mejor se adapte al estado actual de tus registros de ganado.",
                    )
                  : isStepThree
                    ? translate(
                        "Deja listo el espacio para organizar tu ganado antes de entrar al sistema.",
                      )
                    : isStepFour
                      ? translate(
                          "Activa las vacunas requeridas para automatizar los calendarios sanitarios del rebaño.",
                        )
                      : translate(
                          "Tu sistema ya está casi listo para operar con máxima eficiencia.",
                        )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex min-w-[260px] flex-1 items-center gap-2 sm:flex-initial">
              {STEP_LABELS.map((stepLabel, index) => {
                const stepNumber = index + 1;
                const isCompleted = stepNumber < currentStep;
                const isActive = stepNumber === currentStep;
                const isFuture = stepNumber > currentStep;

                return (
                  <div key={stepLabel} className="flex flex-1 items-center gap-2">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors ${
                        isCompleted || isActive
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-muted-foreground"
                      }`}
                    >
                      {isCompleted ? <Check className="h-4 w-4" /> : stepNumber}
                    </div>

                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium transition-colors ${
                          isFuture ? "text-muted-foreground" : "text-foreground"
                        }`}
                      >
                        {translate(stepLabel)}
                      </p>
                    </div>

                    {index < STEP_LABELS.length - 1 && (
                      <div
                        className={`h-px flex-1 transition-colors ${
                          stepNumber < currentStep ? "bg-primary/40" : "bg-border"
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 border-l border-border pl-3">
              <LanguageSwitcher compact />
              <ThemeToggle />
            </div>
          </div>
        </div>

        {isStepOne && (
          <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6 rounded-3xl border border-border/70 bg-card/95 px-6 py-10 shadow-sm sm:px-10">
            <Beef className="h-14 w-14 text-emerald-500" />

            <div className="text-center">
              <h2 className="text-3xl font-semibold tracking-tight">
                <T text="Bienvenido al Sistema de Registro de Ganado" />
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
                <T text="Configura tu sistema en pocos pasos para comenzar a gestionar tu ganado de manera eficiente y transparente." />
              </p>
            </div>

            <Card className="w-full max-w-[640px] border-border/70 bg-muted/50 shadow-none dark:bg-muted/30">
              <CardContent className="space-y-4">
                {WELCOME_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="flex items-start gap-3 rounded-lg px-1 py-1.5"
                    >
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="font-semibold text-foreground">
                          {translate(item.title)}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {translate(item.description)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <div className="flex w-full max-w-[420px] flex-col gap-3">
              <Button
                type="button"
                className="h-12 w-full rounded-lg bg-emerald-500 text-base font-semibold text-white hover:bg-emerald-600"
                onClick={() => setCurrentStep(2)}
              >
                <T text="Comenzar" />
              </Button>
              <Link
                href="/dashboard"
                className="text-center text-sm font-medium text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline"
              >
                <T text="Configurar más tarde" />
              </Link>
            </div>
          </div>
        )}

        {isStepTwo && (
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 rounded-3xl border border-border/70 bg-card/95 px-6 py-10 shadow-sm sm:px-10">
            <div className="text-center">
              <h2 className="text-3xl font-semibold tracking-tight">
                <T text="Registra tus animales" />
              </h2>
              <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
                <T text="Elige el método que mejor se adapte al estado actual de tus registros de ganado." />
              </p>
            </div>

            {animalError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{translate(animalError)}</span>
              </div>
            )}

            {animalNotice && (
              <div className="flex items-center justify-between gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-300">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  {translate(animalNotice)}
                </span>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold">
                  <T text="Animales registrados" />: {registeredAnimalsCount}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div
                onClick={() => setRegistrationMethod("auto")}
                className={`text-left rounded-2xl border p-4 transition ${
                  registrationMethod === "auto"
                    ? "border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/25 shadow-sm"
                    : "border-border bg-card hover:border-emerald-200"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                      <Beef className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">
                        <T text="Auto-generación" />
                      </p>
                      <p className="text-sm text-muted-foreground">
                        <T text="Genera registros secuenciales de aretes o códigos rápidamente." />
                      </p>
                    </div>
                  </div>
                  <div
                    className={`mt-1 flex h-5 w-5 items-center justify-center rounded-full border ${
                      registrationMethod === "auto"
                        ? "border-emerald-500 bg-emerald-500 text-white"
                        : "border-border bg-card text-transparent"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="rangeFrom">
                      <T text="Desde" />
                    </Label>
                    <Input
                      id="rangeFrom"
                      type="number"
                      min="1"
                      value={rangeFrom}
                      onChange={(event) => setRangeFrom(event.target.value)}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="rangeTo">
                      <T text="Hasta" />
                    </Label>
                    <Input
                      id="rangeTo"
                      type="number"
                      min="1"
                      value={rangeTo}
                      onChange={(event) => setRangeTo(event.target.value)}
                      className="mt-1"
                    />
                  </div>
                </div>

                <div className="mt-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300">
                  <T text="Se generarán" /> {generatedCount}{" "}
                  <T text="registros" /> (AR-
                  {String(Math.max(1, Number(rangeFrom) || 1)).padStart(3, "0")}{" "}
                  – AR-
                  {String(Math.max(1, Number(rangeTo) || 1)).padStart(3, "0")})
                </div>

                <Button
                  type="button"
                  variant="outline"
                  disabled={isGeneratingAnimals || generatedCount <= 0}
                  onClick={(event) => {
                    event.stopPropagation();
                    setRegistrationMethod("auto");
                    void handleGenerateAnimals();
                  }}
                  className="mt-4 w-full border-emerald-500 text-foreground hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                >
                  {isGeneratingAnimals && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {isGeneratingAnimals
                    ? translate("Generando...")
                    : translate("Generar registros")}
                </Button>
              </div>

              <div
                onClick={() => setRegistrationMethod("excel")}
                className={`text-left rounded-2xl border p-4 transition ${
                  registrationMethod === "excel"
                    ? "border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/25 shadow-sm"
                    : "border-border bg-card hover:border-emerald-200"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                      <FileSpreadsheet className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">
                        <T text="Importar Excel" />
                      </p>
                      <p className="text-sm text-muted-foreground">
                        <T text="Importa tu listado actual utilizando nuestra plantilla de importación." />
                      </p>
                    </div>
                  </div>
                  <div
                    className={`mt-1 flex h-5 w-5 items-center justify-center rounded-full border ${
                      registrationMethod === "excel"
                        ? "border-emerald-500 bg-emerald-500 text-white"
                        : "border-border bg-card text-transparent"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </div>
                </div>

                <div className="mt-4 rounded-xl border-2 border-dashed border-border bg-muted/40 px-4 py-6 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <CloudUpload className="h-7 w-7 text-muted-foreground" />
                    <p className="max-w-xs text-sm text-muted-foreground">
                      <T text="Arrastra tu archivo aquí o haz clic para seleccionar" />
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null;
                        setSelectedFile(file);
                        setSelectedFileName(file?.name ?? null);
                        setImportReport(null);
                        setAnimalError(null);
                      }}
                    />
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isDownloadingTemplate}
                        onClick={(event) => {
                          event.stopPropagation();
                          setRegistrationMethod("excel");
                          void handleDownloadTemplate();
                        }}
                      >
                        <Download className="h-4 w-4" />
                        {isDownloadingTemplate
                          ? translate("Descargando...")
                          : translate("Descargar plantilla")}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={(event) => {
                          event.stopPropagation();
                          setRegistrationMethod("excel");
                          fileInputRef.current?.click();
                        }}
                      >
                        <T text="Seleccionar archivo" />
                      </Button>
                    </div>
                    {selectedFileName && (
                      <p className="text-xs text-muted-foreground">
                        <T text="Archivo seleccionado:" /> {selectedFileName}
                      </p>
                    )}
                    {selectedFile && (
                      <Button
                        type="button"
                        disabled={isImportingAnimals}
                        onClick={(event) => {
                          event.stopPropagation();
                          setRegistrationMethod("excel");
                          void handleImportExcel();
                        }}
                        className="mt-1 w-full bg-emerald-500 text-white hover:bg-emerald-600"
                      >
                        {isImportingAnimals ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Upload className="h-4 w-4" />
                        )}
                        {isImportingAnimals
                          ? translate("Importando...")
                          : translate("Importar archivo")}
                      </Button>
                    )}
                  </div>
                </div>

                {importReport && importReport.errorCount > 0 && (
                  <div className="mt-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs">
                    <p className="font-medium text-destructive">
                      {importReport.errorCount} <T text="fila(s) con errores:" />
                    </p>
                    <ul className="mt-1 max-h-28 space-y-1 overflow-y-auto text-muted-foreground">
                      {importReport.errors.map((rowError) => (
                        <li key={rowError.row}>
                          <T text="Fila" /> {rowError.row}:{" "}
                          {translate(rowError.reason)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <p className="mt-3 text-center text-xs text-muted-foreground">
                  <T text="Solo se aceptan archivos .xlsx con el formato de la plantilla." />
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(1)}
              >
                <ArrowLeft className="h-4 w-4" />
                <T text="Volver atrás" />
              </Button>
              <Button
                type="button"
                disabled={isGeneratingAnimals || isImportingAnimals}
                className="h-12 w-full rounded-lg bg-emerald-500 text-base font-semibold text-white hover:bg-emerald-600"
                onClick={() => void handleContinueFromAnimals()}
              >
                <T text="Continuar" />
              </Button>
              <Link
                href="/dashboard"
                className="text-center text-sm font-medium text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline"
              >
                <T text="Configurar más tarde" />
              </Link>
            </div>
          </div>
        )}

        {isStepThree && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_0.9fr]">
            <Card className="overflow-hidden border-border/70 shadow-sm">
              <CardHeader className="border-b bg-muted/40">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle>
                      <T text="Listado de Corrales" />
                    </CardTitle>
                    <p className="mt-1 text-sm text-muted-foreground">
                      <T text="Crea al menos un corral para arrancar con tu operación." />
                    </p>
                  </div>
                  <Button type="button" onClick={() => setIsCreateOpen(true)}>
                    <Plus className="h-4 w-4" />
                    <T text="Agregar corral" />
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="p-0">
                {error && (
                  <p className="border-b px-6 py-3 text-sm text-destructive">
                    {translate(error)}
                  </p>
                )}

                <div className="overflow-x-auto">
                  <DataTable
                    columns={columns}
                    data={list?.items ?? []}
                    isLoading={isCorralsLoading}
                    emptyMessage="Todavía no agregaste corrales."
                  />
                </div>
              </CardContent>
            </Card>

            <div className="flex flex-col gap-4">
              <Card className="border-border/70 shadow-sm">
                <CardContent className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      <T text="Corrales creados" />
                    </p>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="text-2xl font-semibold">
                        {totalCorrals}
                      </span>
                    </div>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
                    <Warehouse className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>

              <Card className="border-border/70 shadow-sm">
                <CardContent className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      <T text="Capacidad total" />
                    </p>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="text-2xl font-semibold">
                        {totalCapacity ?? "—"}
                      </span>
                      <span className="text-xs font-medium text-primary">
                        <T text="cabezas" />
                      </span>
                    </div>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
                    <Warehouse className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>

              <Card className="border-primary/20 bg-primary/5 shadow-sm">
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-sm font-medium text-primary">
                      <T text="Recomendación rápida" />
                    </p>
                    <p className="mt-1 text-sm text-foreground/70">
                      <T text="Puedes continuar ahora y completar la configuración después si prefieres." />
                    </p>
                  </div>

                  <div className="flex flex-col gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setCurrentStep(2)}
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <T text="Volver atrás" />
                    </Button>
                    <Button
                      type="button"
                      className="h-12 w-full rounded-lg bg-emerald-500 text-base font-semibold text-white hover:bg-emerald-600"
                      onClick={() => setCurrentStep(4)}
                    >
                      <T text="Continuar" />
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                    <Link
                      href="/dashboard"
                      className="text-center text-sm font-medium text-primary underline-offset-4 transition hover:underline"
                    >
                      <T text="Configurar más tarde" />
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {isStepFour && (
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 rounded-3xl border border-border/70 bg-card/95 px-6 py-10 shadow-sm sm:px-10">
            <div className="text-center">
              <h2 className="text-3xl font-semibold tracking-tight">
                <T text="Selecciona las vacunas que aplicas" />
              </h2>
              <p className="mx-auto mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">
                <T text="Activa las vacunas requeridas para automatizar los calendarios de vacunación del rebaño." />
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {VACCINE_OPTIONS.map((vaccine) => {
                const enabled = Boolean(selectedVaccines[vaccine.id]);

                return (
                  <div
                    key={vaccine.id}
                    className={`flex items-center justify-between gap-4 rounded-2xl border p-4 transition ${
                      enabled
                        ? "border-emerald-500/40 bg-emerald-50/60 dark:bg-emerald-950/30"
                        : "border-border bg-card"
                    }`}
                  >
                    <div className="min-w-0 pr-4">
                      <p className="font-semibold text-foreground">
                        {translate(vaccine.name)}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {translate(vaccine.description)}
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      aria-label={translate(`Activar ${vaccine.name}`)}
                      onClick={() => toggleVaccine(vaccine.id)}
                      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                        enabled ? "bg-emerald-500" : "bg-muted-foreground/30"
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                          enabled ? "translate-x-6" : "translate-x-1"
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(3)}
              >
                <ArrowLeft className="h-4 w-4" />
                <T text="Volver atrás" />
              </Button>
              <Button
                type="button"
                className="h-12 w-full rounded-lg bg-emerald-500 text-base font-semibold text-white hover:bg-emerald-600"
                onClick={handleContinueToSummary}
              >
                <T text="Continuar" />
              </Button>
              <Link
                href="/dashboard"
                className="text-center text-sm font-medium text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline"
              >
                <T text="Configurar más tarde" />
              </Link>
            </div>
          </div>
        )}

        {isStepFive && (
          <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-6 rounded-3xl border border-border/70 bg-card/95 px-6 py-10 shadow-sm sm:px-10">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 shadow-sm dark:text-emerald-400">
              <Check className="h-10 w-10" />
            </div>

            <div className="text-center">
              <h2 className="text-3xl font-semibold tracking-tight">
                <T text="¡Todo listo!" />
              </h2>
              <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
                <T text="Tu sistema de registro de ganado está configurado con éxito y listo para operar a máxima eficiencia." />
              </p>
            </div>

            <div className="w-full">
              <p className="mb-4 text-center text-sm font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                <T text="RESUMEN DE CONFIGURACIÓN" />
              </p>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-2xl border border-border bg-background/60 p-5 shadow-sm">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <T text="Animales registrados" />
                  </p>
                  <p className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
                    {registeredAnimalsCount}
                  </p>
                </div>

                <div className="rounded-2xl border border-border bg-background/60 p-5 shadow-sm">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <T text="Corrales creados" />
                  </p>
                  <p className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
                    {totalCorrals}
                  </p>
                </div>

                <div className="rounded-2xl border border-border bg-background/60 p-5 shadow-sm">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <T text="Vacunas seleccionadas" />
                  </p>
                  <p className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
                    {selectedVaccinesCount}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex w-full max-w-md flex-col gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(4)}
              >
                <ArrowLeft className="h-4 w-4" />
                <T text="Volver atrás" />
              </Button>
              <Button
                type="button"
                className="h-12 w-full rounded-lg bg-emerald-500 text-base font-semibold text-white hover:bg-emerald-600"
                onClick={() => router.push("/dashboard")}
              >
                <T text="Ir al panel principal" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6">
          <div className="w-full max-w-md rounded-2xl bg-background p-6 shadow-2xl ring-1 ring-border">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">
                  <T text="Agregar corral" />
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  <T text="Completa el nombre, el tamaño y la capacidad máxima." />
                </p>
              </div>
              <button
                type="button"
                className="text-muted-foreground transition hover:text-foreground"
                onClick={() => setIsCreateOpen(false)}
                aria-label={translate("Cerrar")}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-6 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="nombre">
                  <T text="Nombre" />
                </Label>
                <Input
                  id="nombre"
                  required
                  value={nombre}
                  onChange={(event) => setNombre(event.target.value)}
                  placeholder={translate("Corral 1")}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="hectareas">
                  <T text="Tamaño (hectáreas)" />
                </Label>
                <Input
                  id="hectareas"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={hectareas}
                  onChange={(event) => setHectareas(event.target.value)}
                  placeholder={translate("12.5")}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="capacidadMaxima">
                  <T text="Capacidad máxima" />
                </Label>
                <Input
                  id="capacidadMaxima"
                  type="number"
                  min="1"
                  required
                  value={capacidadMaxima}
                  onChange={(event) => setCapacidadMaxima(event.target.value)}
                  placeholder={translate("120")}
                />
              </div>

              {formError && (
                <p className="text-sm text-destructive">
                  {translate(formError)}
                </p>
              )}

              <div className="mt-2 flex justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCreateOpen(false)}
                >
                  <T text="Cancelar" />
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting
                    ? translate("Guardando...")
                    : translate("Crear corral")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
