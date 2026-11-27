"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { PowerSyncContext, useQuery } from "@powersync/react";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ListChecks,
  MapPin,
  MapPinOff,
  Move,
  Search,
  TriangleAlert,
} from "lucide-react";
import { useContext, useMemo, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { farmIdOf } from "@/features/auth/farm";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { createTransfer } from "@/features/herd/db";
import { LabeledSelect } from "@/features/herd/components/LabeledSelect";
import {
  BREED_LABEL,
  CATEGORY_LABEL,
  GENDER_LABEL,
} from "@/features/herd/labels";
import type {
  AnimalBreed,
  AnimalCategory,
  AnimalGender,
} from "@/features/herd/types";
import { ApiError } from "@/lib/api/client";
import type { AnimalRecord } from "@/lib/powersync/schema";
import { cn } from "cn";
import { createTransferRequest } from "../api";
import type { Corral } from "../types";

type Step = "destino" | "animales" | "confirmar";

const STEPS: Array<{ id: Step; label: string }> = [
  { id: "destino", label: "Destino" },
  { id: "animales", label: "Animales" },
  { id: "confirmar", label: "Confirmar" },
];

const NO_CORRAL = "__none__";
const MAX_PREVIEW_TAGS = 24;
const MONTH_MS = 30.4375 * 24 * 60 * 60 * 1000;

interface Filters {
  origin: string;
  gender: AnimalGender | "";
  category: AnimalCategory | "";
  minAge: string;
  maxAge: string;
}

const EMPTY_FILTERS: Filters = {
  origin: "",
  gender: "",
  category: "",
  minAge: "",
  maxAge: "",
};

interface MoveAnimalsWizardProps {
  open: boolean;
  corrals: Corral[];
  onOpenChange: (open: boolean) => void;
  onMoved: (count: number, destinationName: string) => void;
}

function today() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function corralLabel(
  corralById: Map<string, Corral>,
  id: string | null | undefined,
) {
  if (!id || id === NO_CORRAL) return "Sin corral";
  return corralById.get(id)?.name ?? "Corral inactivo";
}

function ageInMonths(birthDate: string | null | undefined) {
  if (!birthDate) return null;
  const born = new Date(birthDate).getTime();
  if (Number.isNaN(born)) return null;
  return (Date.now() - born) / MONTH_MS;
}

function toTransferDate(date: string) {
  return date === today()
    ? new Date().toISOString()
    : new Date(`${date}T12:00:00`).toISOString();
}

export function MoveAnimalsWizard({
  open,
  corrals,
  onOpenChange,
  onMoved,
}: MoveAnimalsWizardProps) {
  const translate = useT();
  const db = useContext(PowerSyncContext);
  const { token, user } = useAuth();
  const animalsQuery = useQuery<AnimalRecord>(
    "SELECT id, tag, name, breed, gender, category, birthDate, currentCorralId, status, userId FROM Animal WHERE status = 'ACTIVE' ORDER BY tag",
  );

  const [step, setStep] = useState<Step>("destino");
  const [destination, setDestination] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [date, setDate] = useState(today);
  const [observation, setObservation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const corralById = useMemo(
    () => new Map(corrals.map((corral) => [corral.id, corral])),
    [corrals],
  );
  const destinationId =
    destination === NO_CORRAL ? null : destination || undefined;
  const destinationCorral = destinationId
    ? corralById.get(destinationId)
    : undefined;
  const destinationName =
    destination === NO_CORRAL
      ? "Sin corral asignado"
      : (destinationCorral?.name ?? "");
  const freeSpaces = destinationCorral
    ? destinationCorral.capacidadDisponible
    : Infinity;

  const userId = user ? farmIdOf(user) : undefined;
  const animals = useMemo(
    () => animalsQuery.data.filter((row) => !userId || row.userId === userId),
    [animalsQuery.data, userId],
  );

  const eligible = useMemo(
    () =>
      destinationId === undefined
        ? []
        : animals.filter(
            (animal) => (animal.currentCorralId ?? null) !== destinationId,
          ),
    [animals, destinationId],
  );

  const originOptions = useMemo(() => {
    const options: Record<string, string> = {};
    for (const animal of eligible) {
      const key = animal.currentCorralId ?? NO_CORRAL;
      options[key] = corralLabel(corralById, key);
    }
    return options;
  }, [eligible, corralById]);

  const minAge = filters.minAge === "" ? null : Number(filters.minAge);
  const maxAge = filters.maxAge === "" ? null : Number(filters.maxAge);
  const invalidAgeRange = minAge !== null && maxAge !== null && minAge > maxAge;
  const hasFilters =
    search.trim() !== "" ||
    Object.values(filters).some((value) => value !== "");

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return eligible.filter((animal) => {
      if (
        filters.origin &&
        (animal.currentCorralId ?? NO_CORRAL) !== filters.origin
      )
        return false;
      if (filters.gender && animal.gender !== filters.gender) return false;
      if (filters.category && animal.category !== filters.category)
        return false;
      if (minAge !== null || maxAge !== null) {
        const age = ageInMonths(animal.birthDate);
        if (age === null) return false;
        if (minAge !== null && age < minAge) return false;
        if (maxAge !== null && age > maxAge) return false;
      }
      if (!term) return true;
      return [
        animal.tag,
        animal.name,
        animal.breed ? BREED_LABEL[animal.breed as AnimalBreed] : null,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [eligible, search, filters, minAge, maxAge]);

  const selectedAnimals = useMemo(
    () => eligible.filter((animal) => selected.has(animal.id)),
    [eligible, selected],
  );

  const originGroups = useMemo(() => {
    const groups = new Map<string, number>();
    for (const animal of selectedAnimals) {
      const key = animal.currentCorralId ?? NO_CORRAL;
      groups.set(key, (groups.get(key) ?? 0) + 1);
    }
    return [...groups.entries()].map(([key, count]) => ({
      key,
      name: corralLabel(corralById, key),
      count,
    }));
  }, [selectedAnimals, corralById]);

  const allVisibleSelected =
    visible.length > 0 && visible.every((animal) => selected.has(animal.id));
  const isFull = selected.size >= freeSpaces;
  const stepIndex = STEPS.findIndex((item) => item.id === step);

  function corralName(id: string | null | undefined) {
    return corralLabel(corralById, id);
  }

  function canReach(target: Step) {
    if (target === "destino") return true;
    if (target === "animales") return destinationId !== undefined;
    return destinationId !== undefined && selectedAnimals.length > 0;
  }

  function reset() {
    setStep("destino");
    setDestination("");
    setSelected(new Set());
    setSearch("");
    setFilters(EMPTY_FILTERS);
    setDate(today());
    setObservation("");
    setError(null);
    setIsSubmitting(false);
  }

  function close() {
    reset();
    onOpenChange(false);
  }

  function chooseDestination(value: string) {
    if (value !== destination) {
      setSelected(new Set());
      setFilters((current) => ({ ...current, origin: "" }));
    }
    setDestination(value);
    setError(null);
  }

  function toggleAnimal(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else if (next.size < freeSpaces) next.add(id);
      return next;
    });
  }

  function toggleAllVisible() {
    setSelected((current) => {
      const next = new Set(current);
      if (allVisibleSelected) {
        for (const animal of visible) next.delete(animal.id);
        return next;
      }
      for (const animal of visible) {
        if (next.size >= freeSpaces) break;
        next.add(animal.id);
      }
      return next;
    });
  }

  function goNext() {
    const next = STEPS[stepIndex + 1];
    if (next && canReach(next.id)) {
      setError(null);
      setStep(next.id);
    }
  }

  function goBack() {
    const previous = STEPS[stepIndex - 1];
    if (previous) {
      setError(null);
      setStep(previous.id);
    }
  }

  async function confirm() {
    if (!user || destinationId === undefined || selectedAnimals.length === 0)
      return;
    if (selectedAnimals.length > freeSpaces) {
      setError(
        `El corral de destino solo tiene ${freeSpaces} espacios libres.`,
      );
      return;
    }

    setIsSubmitting(true);
    setError(null);
    const id = crypto.randomUUID();
    const transferDate = toTransferDate(date);
    const note = observation.trim() || null;
    try {
      if (db) {
        await createTransfer(db, {
          id,
          corralToId: destinationId,
          date: transferDate,
          observation: note,
          userId: user.id,
          animals: selectedAnimals.map((animal) => ({
            id: animal.id,
            currentCorralId: animal.currentCorralId ?? null,
          })),
        });
      } else if (token) {
        await createTransferRequest(token, {
          id,
          corralToId: destinationId,
          date: transferDate,
          observation: note ?? undefined,
          details: selectedAnimals.map((animal) => ({ animalId: animal.id })),
        });
      } else {
        setError(
          "Sin conexión y sin base local. Reintenta cuando vuelva la señal.",
        );
        setIsSubmitting(false);
        return;
      }
      onMoved(selectedAnimals.length, destinationName);
      close();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo realizar el traslado",
      );
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
    >
      <DialogPopup className="flex h-[min(92dvh,100%)] max-h-[92dvh] w-[calc(100%-1rem)] max-w-3xl flex-col gap-0 overflow-hidden border-border bg-card p-0 sm:h-auto sm:max-h-[85vh] sm:w-[calc(100%-2rem)]">
        <div className="flex items-center gap-2.5 px-4 pt-4 pr-12 sm:gap-3 sm:px-6 sm:pt-6 sm:pr-14">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted sm:size-10">
            <Move className="size-4 sm:size-5" />
          </span>
          <div className="min-w-0">
            <DialogTitle className="text-base leading-snug sm:text-xl">
              <T text="Mover Animales entre Corrales" />
            </DialogTitle>
            <DialogDescription className="sr-only">
              <T text="Elegí el destino, seleccioná los animales y confirmá el traslado." />
            </DialogDescription>
          </div>
        </div>

        <Tabs
          value={step}
          onValueChange={(value) =>
            canReach(value as Step) && setStep(value as Step)
          }
          className="min-h-0 flex-1 gap-0"
        >
          <TabsList
            variant="line"
            className="h-auto w-full justify-between gap-1 border-b px-3 py-3 group-data-horizontal/tabs:h-auto sm:gap-2 sm:px-6 sm:py-4"
          >
            {STEPS.map((item, index) => {
              const done = index < stepIndex;
              return (
                <div
                  key={item.id}
                  className="flex min-w-0 flex-1 items-center gap-1 last:flex-none sm:gap-2"
                >
                  <TabsTrigger
                    value={item.id}
                    disabled={!canReach(item.id)}
                    className="h-auto min-w-0 flex-none gap-1.5 px-0 text-xs after:hidden sm:gap-2 sm:text-sm"
                  >
                    <span
                      className={cn(
                        "flex size-7 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold sm:size-8 sm:text-xs",
                        index === stepIndex &&
                          "border-primary bg-primary text-primary-foreground",
                        done && "border-primary/40 bg-primary/10 text-primary",
                      )}
                    >
                      {done ? <Check className="size-3.5 sm:size-4" /> : index + 1}
                    </span>
                    <span className="truncate">{translate(item.label)}</span>
                  </TabsTrigger>
                  {index < STEPS.length - 1 && (
                    <span
                      className={cn(
                        "hidden h-px min-w-2 flex-1 bg-border sm:block",
                        done && "bg-primary/40",
                      )}
                    />
                  )}
                </div>
              );
            })}
          </TabsList>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
            <TabsContent value="destino" className="flex flex-col gap-3 sm:gap-4">
              <p className="text-sm text-muted-foreground sm:text-base">
                <T text="Seleccioná el corral al que querés mover los animales." />
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:gap-3">
                <DestinationCard
                  icon={<MapPinOff className="size-5" />}
                  title={translate("Sin corral asignado")}
                  subtitle={translate("Quitar asignación")}
                  selected={destination === NO_CORRAL}
                  onSelect={() => chooseDestination(NO_CORRAL)}
                />
                {corrals.map((corral) => (
                  <DestinationCard
                    key={corral.id}
                    icon={<MapPin className="size-5" />}
                    title={corral.name}
                    subtitle={translate(
                      corral.capacidadDisponible > 0
                        ? `${corral.animalesActuales} animales · ${corral.capacidadDisponible} libres`
                        : `${corral.animalesActuales} animales · Lleno`,
                    )}
                    selected={destination === corral.id}
                    disabled={corral.capacidadDisponible === 0}
                    onSelect={() => chooseDestination(corral.id)}
                  />
                ))}
              </div>
            </TabsContent>

            <TabsContent value="animales" className="flex flex-col gap-3 sm:gap-4">
              <p className="text-sm text-muted-foreground sm:text-base">
                <T text="Seleccioná los animales que querés mover a" />{" "}
                <span className="font-medium text-foreground">
                  {translate(destinationName)}
                </span>
                .
                {destinationCorral && (
                  <>
                    {" "}
                    <T text="Quedan" />{" "}
                    {Math.max(freeSpaces - selected.size, 0)}{" "}
                    <T text="espacios libres." />
                  </>
                )}
              </p>
              <div className="grid grid-cols-1 gap-3 rounded-xl border bg-muted/20 p-3 sm:grid-cols-2 md:grid-cols-3">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs">
                    <T text="Origen" />
                  </Label>
                  <LabeledSelect
                    value={filters.origin}
                    onValueChange={(origin) =>
                      setFilters((current) => ({ ...current, origin }))
                    }
                    options={originOptions}
                    emptyLabel={translate("Todos")}
                    triggerClassName="w-full"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs">
                    <T text="Sexo" />
                  </Label>
                  <LabeledSelect
                    value={filters.gender}
                    onValueChange={(gender) =>
                      setFilters((current) => ({ ...current, gender }))
                    }
                    options={GENDER_LABEL}
                    emptyLabel={translate("Todos")}
                    triggerClassName="w-full"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs">
                    <T text="Categoría" />
                  </Label>
                  <LabeledSelect
                    value={filters.category}
                    onValueChange={(category) =>
                      setFilters((current) => ({ ...current, category }))
                    }
                    options={CATEGORY_LABEL}
                    emptyLabel={translate("Todas")}
                    triggerClassName="w-full"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="min-age" className="text-xs">
                    <T text="Edad mín. (meses)" />
                  </Label>
                  <Input
                    id="min-age"
                    type="number"
                    min="0"
                    value={filters.minAge}
                    onChange={(event) =>
                      setFilters((current) => ({
                        ...current,
                        minAge: event.target.value,
                      }))
                    }
                    placeholder={translate("0")}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="max-age" className="text-xs">
                    <T text="Edad máx. (meses)" />
                  </Label>
                  <Input
                    id="max-age"
                    type="number"
                    min="0"
                    value={filters.maxAge}
                    onChange={(event) =>
                      setFilters((current) => ({
                        ...current,
                        maxAge: event.target.value,
                      }))
                    }
                    placeholder={translate("Sin límite")}
                  />
                </div>
                <div className="flex items-end sm:col-span-2 md:col-span-1">
                  <Button
                    type="button"
                    variant="ghost"
                    className="w-full"
                    disabled={!hasFilters}
                    onClick={() => {
                      setFilters(EMPTY_FILTERS);
                      setSearch("");
                    }}
                  >
                    <T text="Limpiar filtros" />
                  </Button>
                </div>
                {invalidAgeRange && (
                  <p className="col-span-full text-xs text-destructive">
                    <T text="La edad mínima no puede ser mayor que la edad máxima." />
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                <div className="relative min-w-0 flex-1">
                  <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={translate("Buscar animales...")}
                    className="pl-9"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full shrink-0 sm:w-auto"
                  onClick={toggleAllVisible}
                  disabled={visible.length === 0}
                >
                  <ListChecks className="size-4" />
                  <span className="truncate">
                    {allVisibleSelected
                      ? translate("Quitar selección")
                      : translate("Seleccionar todos")}
                  </span>
                </Button>
              </div>

              <p className="text-xs text-muted-foreground">
                <T text="Mostrando" /> {visible.length} <T text="de" />{" "}
                {eligible.length} <T text="animales ·" />{" "}
                {selectedAnimals.length}{" "}
                {selectedAnimals.length === 1
                  ? translate("seleccionado")
                  : translate("seleccionados")}
              </p>

              {visible.length === 0 ? (
                <p className="rounded-xl border p-4 text-center text-sm text-muted-foreground sm:p-6 sm:text-base">
                  {eligible.length === 0
                    ? translate("No hay animales para mover a este destino.")
                    : translate("Ningún animal coincide con los filtros.")}
                </p>
              ) : (
                <ul className="divide-y rounded-xl border">
                  {visible.map((animal) => {
                    const checked = selected.has(animal.id);
                    const blocked = !checked && isFull;
                    return (
                      <li key={animal.id}>
                        <label
                          className={cn(
                            "flex cursor-pointer items-start gap-3 px-3 py-3 hover:bg-muted/50 sm:items-center sm:px-4",
                            blocked && "cursor-not-allowed opacity-50",
                          )}
                        >
                          <input
                            type="checkbox"
                            className="mt-1 size-4 shrink-0 accent-primary sm:mt-0"
                            checked={checked}
                            disabled={blocked}
                            onChange={() => toggleAnimal(animal.id)}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">
                              {animal.tag}
                              {animal.name ? ` · ${animal.name}` : ""}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {[
                                animal.breed
                                  ? translate(
                                      BREED_LABEL[animal.breed as AnimalBreed],
                                    )
                                  : null,
                                animal.gender
                                  ? translate(
                                      GENDER_LABEL[
                                        animal.gender as AnimalGender
                                      ],
                                    )
                                  : null,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                            <Badge
                              variant="secondary"
                              className="mt-1.5 max-w-full truncate sm:hidden"
                            >
                              {translate(corralName(animal.currentCorralId))}
                            </Badge>
                          </span>
                          <Badge
                            variant="secondary"
                            className="hidden max-w-[40%] shrink-0 truncate sm:inline-flex"
                          >
                            {translate(corralName(animal.currentCorralId))}
                          </Badge>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
              {isFull && destinationCorral && (
                <p className="flex items-start gap-2 text-sm text-amber-600 dark:text-amber-400 sm:items-center">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 sm:mt-0" />
                  <span>
                    <T text="Alcanzaste la capacidad de" />{" "}
                    {destinationCorral.name}.
                  </span>
                </p>
              )}
            </TabsContent>

            <TabsContent value="confirmar" className="flex flex-col gap-4 sm:gap-5">
              <p className="text-sm text-muted-foreground sm:text-base">
                <T text="Revisá los detalles y confirmá el traslado." />
              </p>

              <div className="rounded-xl border p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:items-start">
                  <div className="flex min-w-0 flex-col gap-2">
                    <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      <T text="Origen" />
                    </p>
                    {originGroups.map((group) => (
                      <p
                        key={group.key}
                        className="flex items-center justify-between gap-2 text-sm"
                      >
                        <span className="truncate font-medium">
                          {translate(group.name)}
                        </span>
                        <Badge variant="outline" className="shrink-0">
                          {group.count}
                        </Badge>
                      </p>
                    ))}
                  </div>
                  <div
                    className="flex justify-center text-muted-foreground sm:mt-6"
                    aria-hidden
                  >
                    <ArrowRight className="size-5 rotate-90 sm:rotate-0" />
                  </div>
                  <div className="flex min-w-0 flex-col gap-2">
                    <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      <T text="Destino" />
                    </p>
                    <p className="truncate text-sm font-medium">
                      {translate(destinationName)}
                    </p>
                    {destinationCorral && (
                      <p className="text-xs text-muted-foreground">
                        {destinationCorral.animalesActuales} →{" "}
                        {destinationCorral.animalesActuales +
                          selectedAnimals.length}{" "}
                        <T text="de" /> {destinationCorral.capacity}{" "}
                        <T text="animales" />
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-4 border-t pt-4 text-center sm:mt-5">
                  <p className="text-2xl font-semibold sm:text-3xl">
                    {selectedAnimals.length}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {selectedAnimals.length === 1
                      ? translate("animal a mover")
                      : translate("animales a mover")}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {selectedAnimals.slice(0, MAX_PREVIEW_TAGS).map((animal) => (
                  <Badge key={animal.id} variant="secondary">
                    {animal.tag}
                  </Badge>
                ))}
                {selectedAnimals.length > MAX_PREVIEW_TAGS && (
                  <Badge variant="outline">
                    +{selectedAnimals.length - MAX_PREVIEW_TAGS}{" "}
                    <T text="más" />
                  </Badge>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,180px)_1fr]">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="transfer-date">
                    <T text="Fecha" />
                  </Label>
                  <Input
                    id="transfer-date"
                    type="date"
                    max={today()}
                    required
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                    className="w-full min-w-0"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="transfer-observation">
                    <T text="Observación (opcional)" />
                  </Label>
                  <Textarea
                    id="transfer-observation"
                    rows={2}
                    maxLength={500}
                    value={observation}
                    onChange={(event) => setObservation(event.target.value)}
                    placeholder={translate("Ej.: rotación de pastura")}
                  />
                </div>
              </div>

              <p className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
                <T text="Al confirmar se actualizará el corral actual de" />{" "}
                {selectedAnimals.length}{" "}
                {selectedAnimals.length === 1
                  ? translate("animal")
                  : translate("animales")}{" "}
                <T text="y el traslado quedará registrado en el historial." />
              </p>
            </TabsContent>

            {error && (
              <p className="mt-4 text-sm text-destructive">
                {translate(error)}
              </p>
            )}
          </div>
        </Tabs>

        <div className="flex flex-col-reverse gap-2 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-6 sm:py-4">
          {stepIndex > 0 ? (
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              onClick={goBack}
              disabled={isSubmitting}
            >
              <ChevronLeft className="size-4" />
              <T text="Atrás" />
            </Button>
          ) : (
            <span className="hidden sm:block" />
          )}
          <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row sm:gap-3">
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              onClick={close}
              disabled={isSubmitting}
            >
              <T text="Cancelar" />
            </Button>
            {step === "confirmar" ? (
              <Button
                type="button"
                className="w-full sm:w-auto"
                onClick={confirm}
                disabled={isSubmitting || selectedAnimals.length === 0 || !date}
              >
                <Move className="size-4 shrink-0" />
                <span className="truncate">
                  {isSubmitting
                    ? translate("Moviendo...")
                    : translate(`Confirmar traslado (${selectedAnimals.length})`)}
                </span>
              </Button>
            ) : (
              <Button
                type="button"
                className="w-full sm:w-auto"
                onClick={goNext}
                disabled={!canReach(STEPS[stepIndex + 1].id)}
              >
                <T text="Siguiente" />
                {step === "animales" && selectedAnimals.length > 0
                  ? ` (${selectedAnimals.length})`
                  : ""}
              </Button>
            )}
          </div>
        </div>
      </DialogPopup>
    </Dialog>
  );
}

interface DestinationCardProps {
  icon: ReactNode;
  title: string;
  subtitle: string;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

function DestinationCard({
  icon,
  title,
  subtitle,
  selected,
  disabled,
  onSelect,
}: DestinationCardProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      aria-pressed={selected}
      className={cn(
        "flex items-center gap-3 rounded-xl border p-3 text-left transition hover:bg-muted/50 disabled:cursor-not-allowed disabled:opacity-50 sm:p-4",
        selected && "border-primary ring-1 ring-primary",
      )}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted sm:size-10">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{title}</span>
        <span className="block truncate text-xs text-muted-foreground sm:text-sm">
          {subtitle}
        </span>
      </span>
      {selected && <Check className="size-4 shrink-0 text-primary" />}
    </button>
  );
}
