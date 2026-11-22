"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { deadlineMaximum, animalDateMinimum, recordDateError } from "../dates";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Dna, Scale, Syringe } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/features/auth/hooks/useAuth";
import type { Animal } from "@/features/herd/types";
import { ApiError } from "@/lib/api/client";
import { type Activity } from "../api";
import {
  ActivityFields,
  activityFieldsUpdate,
  emptyActivityFields,
} from "./ActivityFields";
import {
  listVaccinesRequest,
  listLivestockAnimalsRequest,
  updateArtificialInseminationRequest,
  updateVaccinationRequest,
  updateWeightingRequest,
  type VaccineOption,
  type WeightingRecordInput,
} from "../records-api";

interface EditSpecializedActivityDialogProps {
  activity: Activity | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void | Promise<void>;
}

export function EditSpecializedActivityDialog({
  activity,
  onOpenChange,
  onSuccess,
}: EditSpecializedActivityDialogProps) {
  const translate = useT();
  const { token } = useAuth();
  const [activityFields, setActivityFields] = useState({
    ...emptyActivityFields,
  });
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [vaccines, setVaccines] = useState<VaccineOption[]>([]);
  const [date, setDate] = useState("");
  const [observation, setObservation] = useState("");
  const [vaccineId, setVaccineId] = useState("");
  const [doseAmount, setDoseAmount] = useState("");
  const [fatherId, setFatherId] = useState("");
  const [motherId, setMotherId] = useState("");
  const [weightRecords, setWeightRecords] = useState<WeightingRecordInput[]>(
    [],
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activity) return;
    setActivityFields({
      title: activity.title,
      description: activity.description ?? "",
      priority: activity.priority,
      expirationDate: activity.expirationDate?.slice(0, 10) ?? "",
      responsibleId: activity.responsibleId ?? "",
    });
    const detailDate =
      activity.Vaccination?.date ??
      activity.Weighting?.date ??
      activity.Breeding?.date;
    setDate(detailDate?.slice(0, 10) ?? "");
    setObservation(
      activity.Vaccination?.observation ??
        activity.Weighting?.observation ??
        "",
    );
    setVaccineId(activity.Vaccination?.VaccinationDetail[0]?.Vaccine.id ?? "");
    const amount = activity.Vaccination?.VaccinationDetail[0]?.doseAmount;
    setDoseAmount(amount == null ? "" : String(amount));
    setFatherId(activity.Breeding?.Father?.id ?? "");
    setMotherId(activity.Breeding?.Mother.id ?? "");
    setWeightRecords(
      activity.Weighting?.details.map((detail) => ({
        animalId: detail.Animal.id,
        weight: detail.weight,
      })) ?? [],
    );
    setError(null);
  }, [activity]);

  useEffect(() => {
    if (!activity || !token) return;
    let cancelled = false;
    async function loadOptions() {
      setIsLoading(true);
      try {
        const [vaccineOptions, animalPages] = await Promise.all([
          activity?.category === "VACCINATION"
            ? listVaccinesRequest(token!)
            : Promise.resolve([] as VaccineOption[]),
          (async () => {
            const all: Animal[] = [];
            let page = 1;
            let total = 0;
            do {
              const result = await listLivestockAnimalsRequest(token!, {
                page,
                limit: 100,
                status: "ACTIVE",
              });
              all.push(...result.items);
              total = result.total;
              page += 1;
            } while (all.length < total);
            return all;
          })(),
        ]);
        if (!cancelled) {
          setVaccines(vaccineOptions);
          setAnimals(animalPages);
        }
      } catch (err) {
        if (!cancelled)
          setError(
            err instanceof ApiError
              ? err.message
              : "No se pudieron cargar los datos para editar.",
          );
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void loadOptions();
    return () => {
      cancelled = true;
    };
  }, [activity, token]);

  const vaccine = useMemo(
    () => vaccines.find((item) => item.id === vaccineId),
    [vaccines, vaccineId],
  );
  const open = activity !== null;
  const specializedType =
    activity?.category === "VACCINATION"
      ? "vaccination"
      : activity?.category === "WEIGHING"
        ? "weighting"
        : "breeding";
  const Icon =
    specializedType === "vaccination"
      ? Syringe
      : specializedType === "weighting"
        ? Scale
        : Dna;

  const dateAnimalIds =
    specializedType === "vaccination"
      ? [activity?.Vaccination?.Animal.id]
      : specializedType === "weighting"
        ? weightRecords.map((record) => record.animalId)
        : [fatherId, motherId];
  const dateMinimum = animalDateMinimum(
    animals.filter((animal) => dateAnimalIds.includes(animal.id)),
  );

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const dateError = recordDateError(date, dateMinimum);
    if (dateError) {
      setError(dateError);
      return;
    }
    if (!token || !activity || !date) return;
    setIsSaving(true);
    setError(null);
    try {
      if (specializedType === "vaccination") {
        if (!vaccineId) throw new Error("Selecciona una vacuna.");
        await updateVaccinationRequest(token, activity.id, {
          ...activityFieldsUpdate(activityFields),
          date,
          vaccineId,
          doseAmount: doseAmount ? Number(doseAmount) : undefined,
          observation: observation || undefined,
        });
      } else if (specializedType === "weighting") {
        if (
          !weightRecords.length ||
          weightRecords.some(
            (record) => !Number.isFinite(record.weight) || record.weight <= 0,
          )
        ) {
          throw new Error(
            "Todos los animales deben tener un peso mayor a cero.",
          );
        }
        await updateWeightingRequest(token, activity.id, {
          ...activityFieldsUpdate(activityFields),
          date,
          observation: observation || undefined,
          records: weightRecords,
        });
      } else {
        if (!fatherId || !motherId)
          throw new Error("Selecciona el toro y la vaca.");
        await updateArtificialInseminationRequest(token, activity.id, {
          ...activityFieldsUpdate(activityFields),
          fatherId,
          motherId,
          date,
          observation: observation || undefined,
        });
      }
      await onSuccess();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "No se pudo guardar la actividad.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <div className="flex items-center gap-3 pr-7">
          <span className="rounded-md bg-primary/10 p-2 text-primary">
            <Icon className="h-5 w-5" />
          </span>
          <div>
            <DialogTitle>
              <T text="Editar" />{" "}
              {specializedType === "vaccination"
                ? translate("vacunación")
                : specializedType === "weighting"
                  ? translate("pesaje")
                  : translate("inseminación")}
            </DialogTitle>
            <DialogDescription>{activity?.title}</DialogDescription>
          </div>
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
            <T text="Cargando animales y vacunas..." />
          </p>
        )}
        <form onSubmit={save} className="mt-5 space-y-4">
          <ActivityFields
            value={activityFields}
            onChange={setActivityFields}
            existingExpirationDate={activity?.expirationDate?.slice(0, 10)}
          />
          <h3 className="text-sm font-semibold">
            <T text="Datos específicos del registro" />
          </h3>
          <p className="text-sm text-muted-foreground">
            <T text="Modifica los datos del registro y guarda los cambios. La fecha puede ser futura, hasta el fin del año actual, y debe ser posterior al nacimiento de los animales. Los campos con * son obligatorios; las observaciones son opcionales." />
          </p>
          <p className="text-sm text-muted-foreground">
            {specializedType === "vaccination"
              ? translate(
                  "Selecciona la vacuna aplicada. La dosis es la cantidad administrada; consulta la vía de administración indicada para esa vacuna.",
                )
              : specializedType === "weighting"
                ? translate(
                    "Ingresa el peso de cada animal en kilogramos. Cada valor debe ser mayor a cero.",
                  )
                : translate(
                    "Selecciona el toro y la vaca del servicio. La fecha corresponde al día de la inseminación.",
                  )}
          </p>
          <label className="block text-sm font-medium">
            <T text="Fecha" /> <span className="text-destructive">*</span>
            <span className="relative mt-1.5 block">
              <CalendarDays className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <input
                required
                type="date"
                min={dateMinimum}
                max={deadlineMaximum()}
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="h-10 w-full rounded-md border bg-background pl-10 pr-3 font-normal"
              />
            </span>
          </label>
          {specializedType === "vaccination" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium">
                <T text="Vacuna" />{" "}
                <select
                  required
                  value={vaccineId}
                  onChange={(event) => setVaccineId(event.target.value)}
                  className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                >
                  <option value="">
                    <T text="Seleccionar vacuna" />
                  </option>
                  {vaccines.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium">
                <T text="Dosis aplicada" />
                <input
                  type="number"
                  min="0.001"
                  step="0.001"
                  value={doseAmount}
                  onChange={(event) => setDoseAmount(event.target.value)}
                  className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                  placeholder={translate("Cantidad")}
                />
              </label>
              {vaccine?.administrationRoute && (
                <p className="text-sm text-muted-foreground sm:col-span-2">
                  <T text="Vía de administración:" />{" "}
                  {vaccine.administrationRoute}
                </p>
              )}
            </div>
          )}
          {specializedType === "weighting" && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">
                <T text="Pesos por animal" />
              </h3>
              <div className="max-h-56 divide-y overflow-y-auto rounded-md border">
                {weightRecords.map((record, index) => {
                  const animal = activity?.Weighting?.details.find(
                    (detail) => detail.Animal.id === record.animalId,
                  )?.Animal;
                  return (
                    <label
                      key={record.animalId}
                      className="flex items-center justify-between gap-4 p-3 text-sm"
                    >
                      <span>
                        {animal?.tag ?? "Animal"}
                        {animal?.name ? ` · ${animal.name}` : ""}
                      </span>
                      <span className="flex items-center gap-2">
                        <input
                          required
                          type="number"
                          min="0.001"
                          step="0.1"
                          value={record.weight}
                          onChange={(event) =>
                            setWeightRecords((current) =>
                              current.map((item, itemIndex) =>
                                itemIndex === index
                                  ? {
                                      ...item,
                                      weight: Number(event.target.value),
                                    }
                                  : item,
                              ),
                            )
                          }
                          className="h-9 w-32 rounded-md border bg-background px-2 text-right"
                        />
                        <span className="text-muted-foreground">
                          <T text="kg" />
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
          {specializedType === "breeding" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium">
                <T text="Toro" />{" "}
                <select
                  required
                  value={fatherId}
                  onChange={(event) => setFatherId(event.target.value)}
                  className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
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
              </label>
              <label className="text-sm font-medium">
                <T text="Vaca" />{" "}
                <select
                  required
                  value={motherId}
                  onChange={(event) => setMotherId(event.target.value)}
                  className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                >
                  <option value="">
                    <T text="Seleccionar vaca" />
                  </option>
                  {animals
                    .filter((animal) => animal.gender === "FEMALE")
                    .map((animal) => (
                      <option key={animal.id} value={animal.id}>
                        {animal.tag}
                        {animal.name ? ` · ${animal.name}` : ""}
                      </option>
                    ))}
                </select>
              </label>
            </div>
          )}
          {specializedType !== "breeding" && (
            <label className="block text-sm font-medium">
              <T text="Observaciones" />
              <textarea
                value={observation}
                onChange={(event) => setObservation(event.target.value)}
                className="mt-1.5 min-h-20 w-full rounded-md border bg-background p-3 font-normal"
              />
            </label>
          )}
          <div className="flex justify-end gap-2 border-t pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              <T text="Cancelar" />
            </Button>
            <Button type="submit" disabled={isSaving || isLoading}>
              {isSaving
                ? translate("Guardando...")
                : translate("Guardar cambios")}
            </Button>
          </div>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
