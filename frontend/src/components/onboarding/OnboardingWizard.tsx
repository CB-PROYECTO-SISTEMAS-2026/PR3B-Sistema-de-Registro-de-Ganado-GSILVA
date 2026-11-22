"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import type { ColumnDef } from "@tanstack/react-table";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Beef,
  Check,
  CheckCircle2,
  CloudUpload,
  FileSpreadsheet,
  Plus,
  Syringe,
  Warehouse,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { DataTable } from "@/components/data-table/DataTable";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PowerSyncContext } from "@powersync/react";
import { useContext } from "react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { farmIdOf } from "@/features/auth/farm";
import { insertCorral } from "@/features/herd/db";
import { useCorrals } from "@/features/corrals/hooks/useCorrals";
import { hasPendingCorralUpload } from "@/features/corrals/sync";
import type { Corral } from "@/features/corrals/types";
import {
  MAX_CORRAL_CAPACITY,
  MAX_CORRAL_SIZE,
  parseCorralCapacity,
  parseCorralSize,
} from "@/features/corrals/capacity";
import { CORRAL_NAME_REGEX } from "@/lib/validation/formats";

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
  const { list, isLoading: isCorralsLoading, error } = useCorrals();
  const [currentStep, setCurrentStep] = useState<OnboardingStep>(initialStep);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [nombre, setNombre] = useState("");
  const [capacidadMaxima, setCapacidadMaxima] = useState("");
  const [hectareas, setHectareas] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [sizeError, setSizeError] = useState<string | null>(null);
  const [capacityError, setCapacityError] = useState<string | null>(null);
  const [vaccineError, setVaccineError] = useState<string | null>(null);
  const [corralSyncNotice, setCorralSyncNotice] = useState<
    "pending" | "synced" | "check-error" | null
  >(null);
  const [createdCorralId, setCreatedCorralId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingVaccines, setIsSavingVaccines] = useState(false);
  const [registrationMethod, setRegistrationMethod] =
    useState<RegistrationMethod>("auto");
  const [rangeFrom, setRangeFrom] = useState("1");
  const [rangeTo, setRangeTo] = useState("150");
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [selectedVaccines, setSelectedVaccines] = useState<
    Record<string, boolean>
  >(() =>
    Object.fromEntries(
      VACCINE_OPTIONS.map((vaccine) => [vaccine.id, vaccine.defaultEnabled]),
    ),
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
    if (!db || !createdCorralId) return;

    let active = true;
    let timeout: ReturnType<typeof setTimeout>;
    const checkSync = async () => {
      try {
        const pending = await hasPendingCorralUpload(db, createdCorralId);
        if (!active) return;
        setCorralSyncNotice(pending ? "pending" : "synced");
        if (pending) timeout = setTimeout(checkSync, 1500);
      } catch (syncError) {
        console.error("No se pudo comprobar la sincronización del corral", syncError);
        if (!active) return;
        setCorralSyncNotice("check-error");
        timeout = setTimeout(checkSync, 5000);
      }
    };

    void checkSync();
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [createdCorralId, db]);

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
    setNameError(null);
    setSizeError(null);
    setCapacityError(null);

    if (!db || !user) {
      setFormError("La base local todavía se está inicializando. Intenta de nuevo.");
      return;
    }
    const trimmedName = nombre.trim();
    if (!trimmedName) {
      setNameError("El nombre del corral es obligatorio.");
      return;
    }
    if (!CORRAL_NAME_REGEX.test(trimmedName)) {
      setNameError(
        "El nombre del corral solo puede contener letras, números, espacios y guiones.",
      );
      return;
    }
    const parsedSize = parseCorralSize(hectareas);
    if (parsedSize === null) {
      setSizeError(
        "El tamaño debe estar entre 0 y 100 hectáreas, con máximo 2 decimales.",
      );
      return;
    }
    const parsedCapacity = parseCorralCapacity(capacidadMaxima);
    if (parsedCapacity === null) {
      setCapacityError("La capacidad debe ser un entero entre 1 y 1000.");
      return;
    }

    setIsSubmitting(true);
    try {
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      await insertCorral(db, {
        id,
        name: trimmedName,
        size: parsedSize,
        capacity: parsedCapacity,
        status: "ACTIVE",
        registerDate: now,
        lastUpdate: now,
        userId: farmIdOf(user),
      });
      setCreatedCorralId(id);
      setCorralSyncNotice("pending");
      setNombre("");
      setHectareas("");
      setCapacidadMaxima("");
      setIsCreateOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "No se pudo guardar el corral",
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

  function toggleVaccine(vaccineId: string) {
    setSelectedVaccines((existing) => ({
      ...existing,
      [vaccineId]: !existing[vaccineId],
    }));
  }

  async function handleContinueToSummary() {
    if (!token) {
      setVaccineError("No se pudieron guardar las vacunas. Reintenta.");
      return;
    }

    setVaccineError(null);
    setIsSavingVaccines(true);
    try {
      const selectedValues = VACCINE_OPTIONS.filter(
        (vaccine) => selectedVaccines[vaccine.id],
      ).map((vaccine) => VACCINE_BACKEND_KEYS[vaccine.id]);

      await updateUserVaccines(selectedValues);
      setCurrentStep(5);
    } catch (error) {
      console.error("No se pudieron guardar las vacunas", error);
      setVaccineError("No se pudieron guardar las vacunas. Reintenta.");
    } finally {
      setIsSavingVaccines(false);
    }
  }

  if (isLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-6 text-sm text-foreground/60">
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
    <div className="min-h-screen bg-background px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-background/85 p-4 shadow-sm backdrop-blur">
          <div>
            <p className="text-sm font-medium text-primary">
              <T text="Paso" />
              {currentStep}
              <T text="de 5" />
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

          <div className="flex min-w-[280px] flex-1 items-center gap-2 sm:flex-initial">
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
        </div>

        {isStepOne && (
          <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6 rounded-3xl border border-border/70 bg-background/95 px-6 py-10 shadow-sm sm:px-10">
            <Beef className="h-14 w-14 text-primary" />

            <div className="text-center">
              <h2 className="text-3xl font-semibold tracking-tight">
                <T text="Bienvenido al Sistema de Registro de Ganado" />
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
                <T text="Configura tu sistema en pocos pasos para comenzar a gestionar tu ganado de manera eficiente y transparente." />
              </p>
            </div>

            <Card className="w-full max-w-[640px] border-border/70 shadow-none">
              <CardContent className="space-y-4">
                {WELCOME_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="flex items-start gap-3 rounded-lg px-1 py-1.5"
                    >
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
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
                className="h-12 w-full rounded-lg text-base font-semibold"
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
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 rounded-3xl border border-border/70 bg-background/95 px-6 py-10 shadow-sm sm:px-10">
            <div className="text-center">
              <h2 className="text-3xl font-semibold tracking-tight">
                <T text="Registra tus animales" />
              </h2>
              <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
                <T text="Elige el método que mejor se adapte al estado actual de tus registros de ganado." />
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div
                onClick={() => setRegistrationMethod("auto")}
                className={`cursor-pointer text-left rounded-2xl border p-4 transition ${
                  registrationMethod === "auto"
                    ? "border-primary bg-primary/10 shadow-sm ring-1 ring-primary/40"
                    : "border-border bg-card hover:border-primary/50 hover:bg-muted/50"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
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
                        ? "border-primary bg-primary text-primary-foreground"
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

                <div className="mt-3 rounded-lg bg-primary/10 px-3 py-2 text-sm text-primary">
                  <T text="Se generarán" />
                  {generatedCount}
                  <T text="registros" />
                </div>

                <Button
                  type="button"
                  variant="outline"
                  className="mt-4 w-full border-primary text-foreground hover:bg-muted"
                >
                  <T text="Generar registros" />
                </Button>
              </div>

              <div
                onClick={() => setRegistrationMethod("excel")}
                className={`cursor-pointer text-left rounded-2xl border p-4 transition ${
                  registrationMethod === "excel"
                    ? "border-primary bg-primary/10 shadow-sm ring-1 ring-primary/40"
                    : "border-border bg-card hover:border-primary/50 hover:bg-muted/50"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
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
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-transparent"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </div>
                </div>

                <div className="mt-4 rounded-xl border-2 border-dashed border-border bg-muted/30 px-4 py-8 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <CloudUpload className="h-7 w-7 text-muted-foreground" />
                    <p className="max-w-xs text-sm text-muted-foreground">
                      <T text="Arrastra tu archivo aquí o haz clic para seleccionar" />
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        setSelectedFileName(file?.name ?? null);
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <T text="Seleccionar archivo" />
                    </Button>
                    {selectedFileName && (
                      <p className="text-xs text-muted-foreground">
                        <T text="Archivo seleccionado:" />
                        {selectedFileName}
                      </p>
                    )}
                  </div>
                </div>

                <p className="mt-3 text-center text-xs text-muted-foreground">
                  <T text="Formatos aceptados: .xlsx, .xls, .csv" />
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              {vaccineError && (
                <p role="alert" className="text-sm text-destructive">
                  {translate(vaccineError)}
                </p>
              )}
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
                className="h-12 w-full rounded-lg text-base font-semibold"
                onClick={() => setCurrentStep(3)}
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
                {corralSyncNotice && (
                  <p
                    role="status"
                    className={`border-b px-6 py-3 text-sm ${
                      corralSyncNotice === "check-error"
                        ? "text-destructive"
                        : "text-muted-foreground"
                    }`}
                  >
                    {corralSyncNotice === "pending" ? (
                      <T text="Guardado localmente. Pendiente de sincronizar." />
                    ) : corralSyncNotice === "synced" ? (
                      <T text="Corral guardado y sincronizado." />
                    ) : (
                      <T text="El corral está guardado localmente, pero no se pudo comprobar si ya se sincronizó." />
                    )}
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
                    <p className="mt-1 text-sm text-muted-foreground">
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
                      className="h-12 w-full rounded-lg text-base font-semibold"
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
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 rounded-3xl border border-border/70 bg-background/95 px-6 py-10 shadow-sm sm:px-10">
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
                        ? "border-primary bg-primary/10 ring-1 ring-primary/30"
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
                        enabled ? "bg-primary" : "bg-muted-foreground/30"
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 rounded-full border border-border bg-background shadow-sm transition-transform ${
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
                className="h-12 w-full rounded-lg text-base font-semibold disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
                onClick={handleContinueToSummary}
                disabled={isSavingVaccines}
              >
                {isSavingVaccines
                  ? translate("Guardando...")
                  : translate("Continuar")}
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
          <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-6 rounded-3xl border border-border/70 bg-background/95 px-6 py-10 shadow-sm sm:px-10">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 text-primary shadow-sm">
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
                <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <T text="Animales registrados" />
                  </p>
                  <p className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
                    {generatedCount}
                  </p>
                </div>

                <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <T text="Corrales creados" />
                  </p>
                  <p className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
                    {totalCorrals}
                  </p>
                </div>

                <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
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
                className="h-12 w-full rounded-lg text-base font-semibold"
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

            <form
              onSubmit={handleCreate}
              className="mt-6 flex flex-col gap-4"
              noValidate
            >
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="nombre">
                  <T text="Nombre" />
                </Label>
                <Input
                  id="nombre"
                  required
                  value={nombre}
                  aria-invalid={Boolean(nameError)}
                  onChange={(event) => {
                    setNombre(
                      event.target.value.replace(/[^\p{L}\p{N}\s-]/gu, ""),
                    );
                    setNameError(null);
                  }}
                  placeholder={translate("Corral 1")}
                />
                {nameError && (
                  <p className="text-xs text-destructive">{nameError}</p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="hectareas">
                  <T text="Tamaño (hectáreas)" />
                </Label>
                <Input
                  id="hectareas"
                  type="number"
                  min="0"
                  max={MAX_CORRAL_SIZE}
                  step="0.01"
                  required
                  value={hectareas}
                  aria-invalid={Boolean(sizeError)}
                  onChange={(event) => {
                    setHectareas(event.target.value);
                    setSizeError(null);
                  }}
                  placeholder={translate("12.5")}
                />
                {sizeError && (
                  <p className="text-xs text-destructive">{sizeError}</p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="capacidadMaxima">
                  <T text="Capacidad máxima" />
                </Label>
                <Input
                  id="capacidadMaxima"
                  type="number"
                  min="1"
                  max={MAX_CORRAL_CAPACITY}
                  step="1"
                  required
                  value={capacidadMaxima}
                  aria-invalid={Boolean(capacityError)}
                  onChange={(event) => {
                    setCapacidadMaxima(event.target.value);
                    setCapacityError(null);
                  }}
                  placeholder={translate("120")}
                />
                {capacityError && (
                  <p className="text-xs text-destructive">{capacityError}</p>
                )}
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
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
                >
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
