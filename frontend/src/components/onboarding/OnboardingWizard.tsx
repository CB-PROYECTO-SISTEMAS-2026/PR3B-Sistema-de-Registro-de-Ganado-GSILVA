"use client";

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
import { useAuth } from "@/features/auth/hooks/useAuth";
import { ApiError } from "@/lib/api/client";
import { createCorralRequest } from "@/features/corrals/api";
import { useCorrals } from "@/features/corrals/hooks/useCorrals";
import type { Corral } from "@/features/corrals/types";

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
        description: "Visualiza métricas claras de rendimiento desde el primer día.",
    },
] as const;

interface OnboardingWizardProps {
    initialStep: OnboardingStep;
}

export function OnboardingWizard({ initialStep }: OnboardingWizardProps) {
    const router = useRouter();
    const { user, token, isLoading, updateUserVaccines } = useAuth();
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
    const [rangeTo, setRangeTo] = useState("150");
    const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
    const [selectedVaccines, setSelectedVaccines] = useState<Record<string, boolean>>(() =>
        Object.fromEntries(
            VACCINE_OPTIONS.map((vaccine) => [vaccine.id, vaccine.defaultEnabled]),
        ),
    );
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        const currentValues = user?.appliedVaccines ?? [];
        setSelectedVaccines(
            VACCINE_OPTIONS.reduce<Record<string, boolean>>((accumulator, vaccine) => {
                const backendKey = VACCINE_BACKEND_KEYS[vaccine.id];
                accumulator[vaccine.id] = currentValues.includes(backendKey)
                    ? true
                    : currentValues.length === 0 && vaccine.defaultEnabled;
                return accumulator;
            }, {}),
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
                        {getValue<number>()} ha
                    </span>
                ),
            },
            {
                header: "Capacidad Máxima",
                accessorKey: "capacity",
                cell: ({ getValue }) => (
                    <span className="text-muted-foreground">
                        {getValue<number>()} cabezas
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
    const selectedVaccinesCount = Object.values(selectedVaccines).filter(Boolean).length;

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
            <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,rgba(34,197,94,0.14),transparent_35%),linear-gradient(to_bottom,#f8fbf8,#ffffff)] px-6 text-sm text-foreground/60">
                Cargando onboarding...
            </div>
        );
    }

    const isStepOne = currentStep === 1;
    const isStepTwo = currentStep === 2;
    const isStepThree = currentStep === 3;
    const isStepFour = currentStep === 4;
    const isStepFive = currentStep === 5;

    return (
        <div className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(34,197,94,0.14),transparent_35%),linear-gradient(to_bottom,#f8fbf8,#ffffff)] px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-background/85 p-4 shadow-sm backdrop-blur">
                    <div>
                        <p className="text-sm font-medium text-primary">
                            Paso {currentStep} de 5
                        </p>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            {isStepOne
                                ? "Bienvenido al Sistema de Registro de Ganado"
                                : isStepTwo
                                    ? "Registra tus animales"
                                    : isStepThree
                                        ? "Configura tus corrales"
                                        : isStepFour
                                            ? "Selecciona tus vacunas"
                                            : "Finaliza la configuración"}
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {isStepOne
                                ? "Configura tu sistema en pocos pasos para comenzar a gestionar tu ganado de manera eficiente y transparente."
                                : isStepTwo
                                    ? "Elige el método que mejor se adapte al estado actual de tus registros de ganado."
                                    : isStepThree
                                        ? "Deja listo el espacio para organizar tu ganado antes de entrar al sistema."
                                        : isStepFour
                                            ? "Activa las vacunas requeridas para automatizar los calendarios sanitarios del rebaño."
                                            : "Tu sistema ya está casi listo para operar con máxima eficiencia."}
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
                                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors ${isCompleted || isActive
                                            ? "border-primary bg-primary text-primary-foreground"
                                            : "border-border bg-background text-muted-foreground"
                                            }`}
                                    >
                                        {isCompleted ? <Check className="h-4 w-4" /> : stepNumber}
                                    </div>

                                    <div className="min-w-0">
                                        <p
                                            className={`text-sm font-medium transition-colors ${isFuture ? "text-muted-foreground" : "text-foreground"
                                                }`}
                                        >
                                            {stepLabel}
                                        </p>
                                    </div>

                                    {index < STEP_LABELS.length - 1 && (
                                        <div
                                            className={`h-px flex-1 transition-colors ${stepNumber < currentStep ? "bg-primary/40" : "bg-border"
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
                        <Beef className="h-14 w-14 text-emerald-500" />

                        <div className="text-center">
                            <h2 className="text-3xl font-semibold tracking-tight">
                                Bienvenido al Sistema de Registro de Ganado
                            </h2>
                            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
                                Configura tu sistema en pocos pasos para comenzar a gestionar tu ganado de manera eficiente y transparente.
                            </p>
                        </div>

                        <Card className="w-full max-w-[640px] border-border/70 bg-[#f6f3ea] shadow-none">
                            <CardContent className="space-y-4">
                                {WELCOME_ITEMS.map((item) => {
                                    const Icon = item.icon;
                                    return (
                                        <div key={item.title} className="flex items-start gap-3 rounded-lg px-1 py-1.5">
                                            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-emerald-50 text-emerald-600">
                                                <Icon className="h-4 w-4" />
                                            </div>
                                            <div>
                                                <p className="font-semibold text-foreground">{item.title}</p>
                                                <p className="text-sm text-muted-foreground">{item.description}</p>
                                            </div>
                                        </div>
                                    );
                                })}
                            </CardContent>
                        </Card>

                        <div className="flex w-full max-w-[420px] flex-col gap-3">
                            <Button
                                type="button"
                                className="h-12 w-full rounded-lg bg-emerald-500 text-base font-semibold hover:bg-emerald-600"
                                onClick={() => setCurrentStep(2)}
                            >
                                Comenzar
                            </Button>
                            <Link
                                href="/dashboard"
                                className="text-center text-sm font-medium text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline"
                            >
                                Configurar más tarde
                            </Link>
                        </div>
                    </div>
                )}

                {isStepTwo && (
                    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 rounded-3xl border border-border/70 bg-background/95 px-6 py-10 shadow-sm sm:px-10">
                        <div className="text-center">
                            <h2 className="text-3xl font-semibold tracking-tight">
                                Registra tus animales
                            </h2>
                            <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
                                Elige el método que mejor se adapte al estado actual de tus registros de ganado.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                            <div
                                onClick={() => setRegistrationMethod("auto")}
                                className={`text-left rounded-2xl border p-4 transition ${registrationMethod === "auto"
                                    ? "border-emerald-500 bg-emerald-50/60 shadow-sm"
                                    : "border-border bg-white hover:border-emerald-200"
                                    }`}
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                                            <Beef className="h-5 w-5" />
                                        </div>
                                        <div>
                                            <p className="font-semibold text-foreground">
                                                Auto-generación
                                            </p>
                                            <p className="text-sm text-muted-foreground">
                                                Genera registros secuenciales de aretes o códigos rápidamente.
                                            </p>
                                        </div>
                                    </div>
                                    <div
                                        className={`mt-1 flex h-5 w-5 items-center justify-center rounded-full border ${registrationMethod === "auto"
                                            ? "border-emerald-500 bg-emerald-500 text-white"
                                            : "border-border bg-white text-transparent"
                                            }`}
                                    >
                                        <Check className="h-3.5 w-3.5" />
                                    </div>
                                </div>

                                <div className="mt-4 grid grid-cols-2 gap-3">
                                    <div>
                                        <Label htmlFor="rangeFrom">Desde</Label>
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
                                        <Label htmlFor="rangeTo">Hasta</Label>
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

                                <div className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                                    Se generarán {generatedCount} registros
                                </div>

                                <Button
                                    type="button"
                                    variant="outline"
                                    className="mt-4 w-full border-emerald-500 text-foreground hover:bg-emerald-50"
                                >
                                    Generar registros
                                </Button>
                            </div>

                            <div
                                onClick={() => setRegistrationMethod("excel")}
                                className={`text-left rounded-2xl border p-4 transition ${registrationMethod === "excel"
                                    ? "border-emerald-500 bg-emerald-50/60 shadow-sm"
                                    : "border-border bg-white hover:border-emerald-200"
                                    }`}
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                                            <FileSpreadsheet className="h-5 w-5" />
                                        </div>
                                        <div>
                                            <p className="font-semibold text-foreground">Importar Excel</p>
                                            <p className="text-sm text-muted-foreground">
                                                Importa tu listado actual utilizando nuestra plantilla de importación.
                                            </p>
                                        </div>
                                    </div>
                                    <div
                                        className={`mt-1 flex h-5 w-5 items-center justify-center rounded-full border ${registrationMethod === "excel"
                                            ? "border-emerald-500 bg-emerald-500 text-white"
                                            : "border-border bg-white text-transparent"
                                            }`}
                                    >
                                        <Check className="h-3.5 w-3.5" />
                                    </div>
                                </div>

                                <div className="mt-4 rounded-xl border-2 border-dashed border-border bg-[#faf8f1] px-4 py-8 text-center">
                                    <div className="flex flex-col items-center gap-3">
                                        <CloudUpload className="h-7 w-7 text-muted-foreground" />
                                        <p className="max-w-xs text-sm text-muted-foreground">
                                            Arrastra tu archivo aquí o haz clic para seleccionar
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
                                            Seleccionar archivo
                                        </Button>
                                        {selectedFileName && (
                                            <p className="text-xs text-muted-foreground">
                                                Archivo seleccionado: {selectedFileName}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <p className="mt-3 text-center text-xs text-muted-foreground">
                                    Formatos aceptados: .xlsx, .xls, .csv
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-col gap-3">
                            <Button type="button" variant="outline" onClick={() => setCurrentStep(1)}>
                                <ArrowLeft className="h-4 w-4" />
                                Volver atrás
                            </Button>
                            <Button
                                type="button"
                                className="h-12 w-full rounded-lg bg-emerald-500 text-base font-semibold hover:bg-emerald-600"
                                onClick={() => setCurrentStep(3)}
                            >
                                Continuar
                            </Button>
                            <Link
                                href="/dashboard"
                                className="text-center text-sm font-medium text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline"
                            >
                                Configurar más tarde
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
                                        <CardTitle>Listado de Corrales</CardTitle>
                                        <p className="mt-1 text-sm text-muted-foreground">
                                            Crea al menos un corral para arrancar con tu operación.
                                        </p>
                                    </div>
                                    <Button type="button" onClick={() => setIsCreateOpen(true)}>
                                        <Plus className="h-4 w-4" />
                                        Agregar corral
                                    </Button>
                                </div>
                            </CardHeader>

                            <CardContent className="p-0">
                                {error && (
                                    <p className="border-b px-6 py-3 text-sm text-destructive">
                                        {error}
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
                                            Corrales creados
                                        </p>
                                        <div className="mt-2 flex items-baseline gap-2">
                                            <span className="text-2xl font-semibold">{totalCorrals}</span>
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
                                            Capacidad total
                                        </p>
                                        <div className="mt-2 flex items-baseline gap-2">
                                            <span className="text-2xl font-semibold">
                                                {totalCapacity ?? "—"}
                                            </span>
                                            <span className="text-xs font-medium text-primary">cabezas</span>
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
                                            Recomendación rápida
                                        </p>
                                        <p className="mt-1 text-sm text-foreground/70">
                                            Puedes continuar ahora y completar la configuración después si
                                            prefieres.
                                        </p>
                                    </div>

                                    <div className="flex flex-col gap-3">
                                        <Button type="button" variant="outline" onClick={() => setCurrentStep(2)}>
                                            <ArrowLeft className="h-4 w-4" />
                                            Volver atrás
                                        </Button>
                                        <Button
                                            type="button"
                                            className="h-12 w-full rounded-lg bg-emerald-500 text-base font-semibold hover:bg-emerald-600"
                                            onClick={() => setCurrentStep(4)}
                                        >
                                            Continuar
                                            <ArrowRight className="h-4 w-4" />
                                        </Button>
                                        <Link
                                            href="/dashboard"
                                            className="text-center text-sm font-medium text-primary underline-offset-4 transition hover:underline"
                                        >
                                            Configurar más tarde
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
                                Selecciona las vacunas que aplicas
                            </h2>
                            <p className="mx-auto mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">
                                Activa las vacunas requeridas para automatizar los calendarios de vacunación del rebaño.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {VACCINE_OPTIONS.map((vaccine) => {
                                const enabled = Boolean(selectedVaccines[vaccine.id]);

                                return (
                                    <div
                                        key={vaccine.id}
                                        className={`flex items-center justify-between gap-4 rounded-2xl border p-4 transition ${enabled
                                                ? "border-emerald-200 bg-emerald-50/60"
                                                : "border-border bg-white"
                                            }`}
                                    >
                                        <div className="min-w-0 pr-4">
                                            <p className="font-semibold text-foreground">{vaccine.name}</p>
                                            <p className="mt-1 text-sm text-muted-foreground">
                                                {vaccine.description}
                                            </p>
                                        </div>

                                        <button
                                            type="button"
                                            role="switch"
                                            aria-checked={enabled}
                                            aria-label={`Activar ${vaccine.name}`}
                                            onClick={() => toggleVaccine(vaccine.id)}
                                            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${enabled ? "bg-emerald-500" : "bg-muted-foreground/30"
                                                }`}
                                        >
                                            <span
                                                className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${enabled ? "translate-x-6" : "translate-x-1"
                                                    }`}
                                            />
                                        </button>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="flex flex-col gap-3">
                            <Button type="button" variant="outline" onClick={() => setCurrentStep(3)}>
                                <ArrowLeft className="h-4 w-4" />
                                Volver atrás
                            </Button>
                            <Button
                                type="button"
                                className="h-12 w-full rounded-lg bg-emerald-500 text-base font-semibold hover:bg-emerald-600"
                                onClick={handleContinueToSummary}
                            >
                                Continuar
                            </Button>
                            <Link
                                href="/dashboard"
                                className="text-center text-sm font-medium text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline"
                            >
                                Configurar más tarde
                            </Link>
                        </div>
                    </div>
                )}

                {isStepFive && (
                    <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-6 rounded-3xl border border-border/70 bg-background/95 px-6 py-10 shadow-sm sm:px-10">
                        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 shadow-sm">
                            <Check className="h-10 w-10" />
                        </div>

                        <div className="text-center">
                            <h2 className="text-3xl font-semibold tracking-tight">¡Todo listo!</h2>
                            <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
                                Tu sistema de registro de ganado está configurado con éxito y listo para operar a máxima eficiencia.
                            </p>
                        </div>

                        <div className="w-full">
                            <p className="mb-4 text-center text-sm font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                                RESUMEN DE CONFIGURACIÓN
                            </p>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                <div className="rounded-2xl border border-border bg-white p-5 shadow-sm">
                                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                        Animales registrados
                                    </p>
                                    <p className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
                                        {generatedCount}
                                    </p>
                                </div>

                                <div className="rounded-2xl border border-border bg-white p-5 shadow-sm">
                                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                        Corrales creados
                                    </p>
                                    <p className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
                                        {totalCorrals}
                                    </p>
                                </div>

                                <div className="rounded-2xl border border-border bg-white p-5 shadow-sm">
                                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                        Vacunas seleccionadas
                                    </p>
                                    <p className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
                                        {selectedVaccinesCount}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="flex w-full max-w-md flex-col gap-3">
                            <Button type="button" variant="outline" onClick={() => setCurrentStep(4)}>
                                <ArrowLeft className="h-4 w-4" />
                                Volver atrás
                            </Button>
                            <Button
                                type="button"
                                className="h-12 w-full rounded-lg bg-emerald-500 text-base font-semibold hover:bg-emerald-600"
                                onClick={() => router.push("/dashboard")}
                            >
                                Ir al panel principal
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
                                    Agregar corral
                                </h2>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    Completa el nombre, el tamaño y la capacidad máxima.
                                </p>
                            </div>
                            <button
                                type="button"
                                className="text-muted-foreground transition hover:text-foreground"
                                onClick={() => setIsCreateOpen(false)}
                                aria-label="Cerrar"
                            >
                                ×
                            </button>
                        </div>

                        <form onSubmit={handleCreate} className="mt-6 flex flex-col gap-4">
                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor="nombre">Nombre</Label>
                                <Input
                                    id="nombre"
                                    required
                                    value={nombre}
                                    onChange={(event) => setNombre(event.target.value)}
                                    placeholder="Corral 1"
                                />
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor="hectareas">Tamaño (hectáreas)</Label>
                                <Input
                                    id="hectareas"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    required
                                    value={hectareas}
                                    onChange={(event) => setHectareas(event.target.value)}
                                    placeholder="12.5"
                                />
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor="capacidadMaxima">Capacidad máxima</Label>
                                <Input
                                    id="capacidadMaxima"
                                    type="number"
                                    min="1"
                                    required
                                    value={capacidadMaxima}
                                    onChange={(event) => setCapacidadMaxima(event.target.value)}
                                    placeholder="120"
                                />
                            </div>

                            {formError && <p className="text-sm text-destructive">{formError}</p>}

                            <div className="mt-2 flex justify-end gap-3">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setIsCreateOpen(false)}
                                >
                                    Cancelar
                                </Button>
                                <Button type="submit" disabled={isSubmitting}>
                                    {isSubmitting ? "Guardando..." : "Crear corral"}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}