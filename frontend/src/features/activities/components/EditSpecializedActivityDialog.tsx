"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import {
  activityToday,
  deadlineMaximum,
  animalDateMinimum,
  laterCalendarDay,
  recordDateError,
} from "../dates";

import { useContext, useEffect, useState } from "react";
import { PowerSyncContext } from "@powersync/react";
import {
  Baby,
  Dna,
  Plus,
  Scale,
  Stethoscope,
  Syringe,
  Trash2,
  TriangleAlert,
} from "lucide-react";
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
  updateCalvingOffline,
  updateInseminationOffline,
  updatePregnancyCheckOffline,
  updatePregnancyLossOffline,
  updateVaccinationOffline,
  updateWeightingOffline,
} from "../offline";
import {
  getBreedingBatchRequest,
  getVaccinationBatchRequest,
  listVaccinesRequest,
  listLivestockAnimalsRequest,
  updateArtificialInseminationRequest,
  updateCalvingRequest,
  updatePregnancyCheckRequest,
  updatePregnancyLossRequest,
  updateVaccinationRequest,
  updateWeightingRequest,
  type BreedingServiceType,
  type VaccineOption,
  type WeightingRecordInput,
} from "../records-api";

type ClinicalType =
  | "vaccination"
  | "weighting"
  | "breeding"
  | "calving"
  | "check"
  | "loss";

const LOSS_TYPES = [
  { value: "ABORTION", label: "Aborto" },
  { value: "EMBRYONIC_LOSS", label: "Pérdida embrionaria" },
  { value: "STILLBIRTH", label: "Mortinato" },
  { value: "OTHER", label: "Otro" },
] as const;

function clinicalTypeOf(activity: Activity | null): ClinicalType | null {
  if (!activity) return null;
  if (activity.Vaccination) return "vaccination";
  if (activity.Weighting) return "weighting";
  if (activity.Breeding && activity.category === "INSEMINATION") return "breeding";
  if (activity.Calving) return "calving";
  if (activity.PregnancyLoss) return "loss";
  if (activity.PregnancyCheck) return "check";
  return null;
}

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
  const { token, user } = useAuth();
  const db = useContext(PowerSyncContext);
  const offline = typeof navigator !== "undefined" && !navigator.onLine;
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [vaccines, setVaccines] = useState<VaccineOption[]>([]);
  const [date, setDate] = useState("");
  const [observation, setObservation] = useState("");
  const [vaccineId, setVaccineId] = useState("");
  const [doseAmount, setDoseAmount] = useState("");
  const [administrationRoute, setAdministrationRoute] = useState("");
  const [vaccinationAnimalIds, setVaccinationAnimalIds] = useState<string[]>(
    [],
  );
  const [fatherId, setFatherId] = useState("");
  const [breedingMotherIds, setBreedingMotherIds] = useState<string[]>([]);
  const [breedingType, setBreedingType] =
    useState<BreedingServiceType>("ARTIFICIAL_INSEMINATION");
  const [weightRecords, setWeightRecords] = useState<WeightingRecordInput[]>(
    [],
  );
  const [animalLabels, setAnimalLabels] = useState<
    Record<string, { tag: string; name: string | null }>
  >({});
  const [addAnimalId, setAddAnimalId] = useState("");
  const [method, setMethod] = useState<"RECTAL" | "ULTRASOUND">("RECTAL");
  const [diagnosis, setDiagnosis] = useState<"PREGNANT" | "NOT_PREGNANT">(
    "PREGNANT",
  );
  const [lossType, setLossType] =
    useState<(typeof LOSS_TYPES)[number]["value"]>("ABORTION");
  const [probableCause, setProbableCause] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const specializedType = clinicalTypeOf(activity);

  useEffect(() => {
    if (!activity || !specializedType) return;
    const detailDate =
      activity.Vaccination?.date ??
      activity.Weighting?.date ??
      activity.Breeding?.date ??
      activity.Calving?.date ??
      activity.PregnancyCheck?.date ??
      activity.PregnancyLoss?.date;
    setDate(detailDate?.slice(0, 10) ?? "");
    setObservation(
      activity.Vaccination?.observation ??
        activity.Weighting?.observation ??
        activity.Calving?.observation ??
        activity.PregnancyCheck?.observation ??
        activity.PregnancyLoss?.observation ??
        "",
    );
    setVaccineId(activity.Vaccination?.VaccinationDetail[0]?.Vaccine.id ?? "");
    const amount = activity.Vaccination?.VaccinationDetail[0]?.doseAmount;
    setDoseAmount(amount == null ? "" : String(amount));
    setAdministrationRoute("");
    const vaccinationAnimal = activity.Vaccination?.Animal;
    setVaccinationAnimalIds(
      vaccinationAnimal?.id ? [vaccinationAnimal.id] : [],
    );
    setFatherId(activity.Breeding?.Father?.id ?? "");
    const breedingMother = activity.Breeding?.Mother;
    setBreedingMotherIds(breedingMother?.id ? [breedingMother.id] : []);
    setBreedingType(
      activity.Breeding?.type === "NATURAL_MATING"
        ? "NATURAL_MATING"
        : "ARTIFICIAL_INSEMINATION",
    );
    const labels: Record<string, { tag: string; name: string | null }> = {};
    if (vaccinationAnimal) {
      labels[vaccinationAnimal.id] = {
        tag: vaccinationAnimal.tag,
        name: vaccinationAnimal.name,
      };
    }
    if (breedingMother) {
      labels[breedingMother.id] = {
        tag: breedingMother.tag,
        name: breedingMother.name,
      };
    }
    const records =
      activity.Weighting?.details.map((detail) => {
        labels[detail.Animal.id] = {
          tag: detail.Animal.tag,
          name: detail.Animal.name,
        };
        return { animalId: detail.Animal.id, weight: detail.weight };
      }) ?? [];
    setAnimalLabels(labels);
    setWeightRecords(records);
    setAddAnimalId("");
    setMethod(activity.PregnancyCheck?.method ?? "RECTAL");
    setDiagnosis(activity.PregnancyCheck?.diagnosis ?? "PREGNANT");
    setLossType(activity.PregnancyLoss?.type ?? "ABORTION");
    setProbableCause(activity.PregnancyLoss?.probableCause ?? "");
    setError(null);
  }, [activity, specializedType]);

  useEffect(() => {
    if (!activity || !specializedType) return;
    let cancelled = false;
    async function loadOptions() {
      setIsLoading(true);
      try {
        const needsAnimals =
          specializedType === "vaccination" ||
          specializedType === "weighting" ||
          specializedType === "breeding";
        const useLocal = (!token || offline) && db;

        if (useLocal) {
          const animalRows = needsAnimals
            ? await db!.getAll<{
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
              )
            : [];
          const mappedAnimals = animalRows.map(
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
          const vaccineRows =
            specializedType === "vaccination"
              ? await db!.getAll<{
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
                )
              : [];
          const vaccineOptions: VaccineOption[] = vaccineRows.map((row) => ({
            id: row.id,
            name: row.name,
            lot: null,
            dose: row.dose,
            administrationRoute: row.administrationRoute,
            description: row.type,
          }));

          let vaccinationBatch: {
            vaccineId: string | null;
            doseAmount: number | null;
            administrationRoute: string | null;
            animals: { animalId: string; tag: string; name: string | null }[];
          } | null = null;
          if (specializedType === "vaccination") {
            const current = await db!.getOptional<{
              animalId: string;
              batchId: string | null;
            }>("SELECT animalId, batchId FROM Vaccination WHERE id = ?", [
              activity!.id,
            ]);
            const siblingRows = current?.batchId
              ? await db!.getAll<{
                  id: string;
                  animalId: string;
                  tag: string | null;
                  name: string | null;
                }>(
                  `SELECT v.id, v.animalId, a.tag, a.name
                   FROM Vaccination v
                   LEFT JOIN Animal a ON a.id = v.animalId
                   WHERE v.batchId = ?`,
                  [current.batchId],
                )
              : current
                ? await db!.getAll<{
                    id: string;
                    animalId: string;
                    tag: string | null;
                    name: string | null;
                  }>(
                    `SELECT v.id, v.animalId, a.tag, a.name
                     FROM Vaccination v
                     LEFT JOIN Animal a ON a.id = v.animalId
                     WHERE v.id = ?`,
                    [activity!.id],
                  )
                : [];
            const detail = await db!.getOptional<{
              vaccineId: string;
              doseAmount: number | null;
            }>(
              "SELECT vaccineId, doseAmount FROM VaccinationDetail WHERE vaccinationId = ? LIMIT 1",
              [activity!.id],
            );
            const vaccine = detail?.vaccineId
              ? await db!.getOptional<{ administrationRoute: string | null }>(
                  "SELECT administrationRoute FROM Vaccine WHERE id = ?",
                  [detail.vaccineId],
                )
              : null;
            vaccinationBatch = {
              vaccineId: detail?.vaccineId ?? null,
              doseAmount: detail?.doseAmount ?? null,
              administrationRoute: vaccine?.administrationRoute ?? null,
              animals: siblingRows.map((row) => ({
                animalId: row.animalId,
                tag: row.tag ?? row.animalId,
                name: row.name,
              })),
            };
          }

          let breedingBatch: {
            fatherId: string | null;
            type: string;
            mothers: { animalId: string; tag: string; name: string | null }[];
          } | null = null;
          if (specializedType === "breeding") {
            const current = await db!.getOptional<{
              fatherId: string | null;
              motherId: string;
              batchId: string | null;
              type: string | null;
            }>(
              "SELECT fatherId, motherId, batchId, type FROM Breeding WHERE id = ?",
              [activity!.id],
            );
            const siblingRows = current?.batchId
              ? await db!.getAll<{
                  motherId: string;
                  tag: string | null;
                  name: string | null;
                }>(
                  `SELECT b.motherId, a.tag, a.name
                   FROM Breeding b
                   LEFT JOIN Animal a ON a.id = b.motherId
                   WHERE b.batchId = ?`,
                  [current.batchId],
                )
              : current
                ? await db!.getAll<{
                    motherId: string;
                    tag: string | null;
                    name: string | null;
                  }>(
                    `SELECT b.motherId, a.tag, a.name
                     FROM Breeding b
                     LEFT JOIN Animal a ON a.id = b.motherId
                     WHERE b.id = ?`,
                    [activity!.id],
                  )
                : [];
            breedingBatch = {
              fatherId: current?.fatherId ?? null,
              type: current?.type ?? "ARTIFICIAL_INSEMINATION",
              mothers: siblingRows.map((row) => ({
                animalId: row.motherId,
                tag: row.tag ?? row.motherId,
                name: row.name,
              })),
            };
          }

          if (!cancelled) {
            setVaccines(vaccineOptions);
            setAnimals(mappedAnimals);
            if (mappedAnimals.length) {
              setAnimalLabels((current) => {
                const next = { ...current };
                for (const animal of mappedAnimals) {
                  next[animal.id] = { tag: animal.tag, name: animal.name };
                }
                return next;
              });
            }
            if (vaccinationBatch) {
              setVaccinationAnimalIds(
                vaccinationBatch.animals.map((item) => item.animalId),
              );
              setAdministrationRoute(
                vaccinationBatch.administrationRoute ?? "",
              );
              if (vaccinationBatch.vaccineId) {
                setVaccineId(vaccinationBatch.vaccineId);
              }
              if (vaccinationBatch.doseAmount != null) {
                setDoseAmount(String(vaccinationBatch.doseAmount));
              }
              setAnimalLabels((current) => {
                const next = { ...current };
                for (const item of vaccinationBatch.animals) {
                  next[item.animalId] = { tag: item.tag, name: item.name };
                }
                return next;
              });
            }
            if (breedingBatch) {
              setFatherId(breedingBatch.fatherId ?? "");
              setBreedingType(
                breedingBatch.type === "NATURAL_MATING"
                  ? "NATURAL_MATING"
                  : "ARTIFICIAL_INSEMINATION",
              );
              setBreedingMotherIds(
                breedingBatch.mothers.map((item) => item.animalId),
              );
              setAnimalLabels((current) => {
                const next = { ...current };
                for (const item of breedingBatch.mothers) {
                  next[item.animalId] = { tag: item.tag, name: item.name };
                }
                return next;
              });
            }
          }
          return;
        }

        if (!token) {
          throw new Error("No hay sesión ni base local para corregir.");
        }

        const [vaccineOptions, animalPages, vaccinationBatch, breedingBatch] =
          await Promise.all([
            specializedType === "vaccination"
              ? listVaccinesRequest(token)
              : Promise.resolve([] as VaccineOption[]),
            needsAnimals
              ? (async () => {
                  const all: Animal[] = [];
                  let page = 1;
                  let total = 0;
                  do {
                    const result = await listLivestockAnimalsRequest(token, {
                      page,
                      limit: 100,
                      status: "ACTIVE",
                    });
                    all.push(...result.items);
                    total = result.total;
                    page += 1;
                  } while (all.length < total);
                  return all;
                })()
              : Promise.resolve([] as Animal[]),
            specializedType === "vaccination"
              ? getVaccinationBatchRequest(token, activity!.id)
              : Promise.resolve(null),
            specializedType === "breeding"
              ? getBreedingBatchRequest(token, activity!.id)
              : Promise.resolve(null),
          ]);
        if (!cancelled) {
          setVaccines(vaccineOptions);
          setAnimals(animalPages);
          if (animalPages.length) {
            setAnimalLabels((current) => {
              const next = { ...current };
              for (const animal of animalPages) {
                next[animal.id] = { tag: animal.tag, name: animal.name };
              }
              return next;
            });
          }
          if (vaccinationBatch) {
            setVaccinationAnimalIds(
              vaccinationBatch.animals.map((item) => item.animalId),
            );
            setAdministrationRoute(vaccinationBatch.administrationRoute ?? "");
            if (vaccinationBatch.vaccineId) setVaccineId(vaccinationBatch.vaccineId);
            if (vaccinationBatch.doseAmount != null) {
              setDoseAmount(String(vaccinationBatch.doseAmount));
            }
            setAnimalLabels((current) => {
              const next = { ...current };
              for (const item of vaccinationBatch.animals) {
                next[item.animalId] = { tag: item.tag, name: item.name };
              }
              return next;
            });
          }
          if (breedingBatch) {
            setFatherId(breedingBatch.fatherId ?? "");
            setBreedingType(
              breedingBatch.type === "NATURAL_MATING"
                ? "NATURAL_MATING"
                : "ARTIFICIAL_INSEMINATION",
            );
            setBreedingMotherIds(
              breedingBatch.mothers.map((item) => item.animalId),
            );
            setAnimalLabels((current) => {
              const next = { ...current };
              for (const item of breedingBatch.mothers) {
                next[item.animalId] = { tag: item.tag, name: item.name };
              }
              return next;
            });
          }
        }
      } catch (err) {
        if (!cancelled)
          setError(
            err instanceof ApiError
              ? err.message
              : err instanceof Error
                ? err.message
                : "No se pudieron cargar los datos para corregir.",
          );
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void loadOptions();
    return () => {
      cancelled = true;
    };
  }, [activity, token, specializedType, offline, db]);

  const open = activity !== null && specializedType !== null;
  const batchAnimalsLocked = offline;

  const Icon =
    specializedType === "vaccination"
      ? Syringe
      : specializedType === "weighting"
        ? Scale
        : specializedType === "breeding"
          ? Dna
          : specializedType === "calving"
            ? Baby
            : specializedType === "loss"
              ? TriangleAlert
              : Stethoscope;

  const typeLabel =
    specializedType === "vaccination"
      ? translate("vacunación")
      : specializedType === "weighting"
        ? translate("pesaje")
        : specializedType === "breeding"
          ? breedingType === "NATURAL_MATING"
            ? translate("monta natural")
            : translate("inseminación artificial")
          : specializedType === "calving"
            ? translate("parto")
            : specializedType === "check"
              ? translate("detección de preñez")
              : translate("pérdida de preñez");

  const dateLabel =
    specializedType === "vaccination"
      ? translate("Fecha de vacunación")
      : specializedType === "weighting"
        ? translate("Fecha del pesaje")
        : specializedType === "breeding"
          ? translate("Fecha de servicio")
          : specializedType === "calving"
            ? translate("Fecha del parto")
            : specializedType === "check"
              ? translate("Fecha del chequeo")
              : translate("Fecha de la pérdida");

  const dateAnimalIds =
    specializedType === "vaccination"
      ? vaccinationAnimalIds
      : specializedType === "weighting"
        ? weightRecords.map((record) => record.animalId)
        : specializedType === "breeding"
          ? [fatherId, ...breedingMotherIds]
          : [];
  const animalDateMin = animalDateMinimum(
    animals.filter((animal) => dateAnimalIds.includes(animal.id)),
  );
  const dateMinimum =
    specializedType === "breeding"
      ? laterCalendarDay(animalDateMin, activityToday())
      : animalDateMin;

  const availableToAddWeight = animals.filter(
    (animal) => !weightRecords.some((record) => record.animalId === animal.id),
  );
  const availableToAddVaccination = animals.filter(
    (animal) => !vaccinationAnimalIds.includes(animal.id),
  );
  const availableToAddBreeding = animals.filter(
    (animal) =>
      animal.gender === "FEMALE" && !breedingMotherIds.includes(animal.id),
  );

  function rememberAnimal(animal: Animal) {
    setAnimalLabels((current) => ({
      ...current,
      [animal.id]: { tag: animal.tag, name: animal.name },
    }));
  }

  function addWeightLine() {
    if (!addAnimalId) return;
    const animal = animals.find((item) => item.id === addAnimalId);
    if (!animal) return;
    setWeightRecords((current) => [
      ...current,
      { animalId: animal.id, weight: 0 },
    ]);
    rememberAnimal(animal);
    setAddAnimalId("");
  }

  function removeWeightLine(animalId: string) {
    setWeightRecords((current) =>
      current.filter((record) => record.animalId !== animalId),
    );
  }

  function addVaccinationAnimal() {
    if (!addAnimalId) return;
    const animal = animals.find((item) => item.id === addAnimalId);
    if (!animal) return;
    setVaccinationAnimalIds((current) =>
      current.includes(animal.id) ? current : [...current, animal.id],
    );
    rememberAnimal(animal);
    setAddAnimalId("");
  }

  function removeVaccinationAnimal(animalId: string) {
    setVaccinationAnimalIds((current) =>
      current.filter((id) => id !== animalId),
    );
  }

  function addBreedingMother() {
    if (!addAnimalId) return;
    const animal = animals.find((item) => item.id === addAnimalId);
    if (!animal) return;
    setBreedingMotherIds((current) =>
      current.includes(animal.id) ? current : [...current, animal.id],
    );
    rememberAnimal(animal);
    setAddAnimalId("");
  }

  function removeBreedingMother(animalId: string) {
    setBreedingMotherIds((current) =>
      current.filter((id) => id !== animalId),
    );
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activity || !date || !specializedType) return;
    if (
      specializedType === "vaccination" ||
      specializedType === "weighting" ||
      specializedType === "breeding"
    ) {
      const dateError = recordDateError(
        date,
        dateMinimum,
        specializedType === "breeding"
          ? "La fecha de servicio no puede ser anterior a hoy."
          : undefined,
      );
      if (dateError) {
        setError(dateError);
        return;
      }
    }
    setIsSaving(true);
    setError(null);
    try {
      const ownerId = user?.id;
      const useLocal = (!token || offline) && db && ownerId;

      if (specializedType === "vaccination") {
        if (!vaccineId) throw new Error("Selecciona una vacuna.");
        if (!vaccinationAnimalIds.length) {
          throw new Error("Agrega al menos un animal a la vacunación.");
        }
        if (useLocal) {
          await updateVaccinationOffline(db, ownerId, activity.id, {
            date,
            vaccineId,
            animalIds: vaccinationAnimalIds,
            doseAmount: doseAmount ? Number(doseAmount) : undefined,
            observation: observation || undefined,
            administrationRoute,
          });
        } else if (token) {
          await updateVaccinationRequest(token, activity.id, {
            date,
            vaccineId,
            animalIds: vaccinationAnimalIds,
            doseAmount: doseAmount ? Number(doseAmount) : undefined,
            observation: observation || undefined,
            administrationRoute,
          });
        } else {
          throw new Error("No hay sesión ni base local para guardar offline.");
        }
      } else if (specializedType === "weighting") {
        if (
          !weightRecords.length ||
          weightRecords.some(
            (record) => !Number.isFinite(record.weight) || record.weight <= 0,
          )
        ) {
          throw new Error(
            "Agrega al menos un animal con peso mayor a cero.",
          );
        }
        if (useLocal) {
          await updateWeightingOffline(db, activity.id, {
            date,
            observation: observation || undefined,
            records: weightRecords,
          });
        } else if (token) {
          await updateWeightingRequest(token, activity.id, {
            date,
            observation: observation || undefined,
            records: weightRecords,
          });
        } else {
          throw new Error("No hay sesión ni base local para guardar offline.");
        }
      } else if (specializedType === "breeding") {
        if (!fatherId || !breedingMotherIds.length) {
          throw new Error("Selecciona el toro y al menos una vaca.");
        }
        if (useLocal) {
          await updateInseminationOffline(db, ownerId, activity.id, {
            fatherId,
            motherIds: breedingMotherIds,
            date,
            type: breedingType,
            observation: observation || undefined,
          });
        } else if (token) {
          await updateArtificialInseminationRequest(token, activity.id, {
            fatherId,
            motherIds: breedingMotherIds,
            date,
            type: breedingType,
            observation: observation || undefined,
          });
        } else {
          throw new Error("No hay sesión ni base local para guardar offline.");
        }
      } else if (specializedType === "calving") {
        if (useLocal) {
          await updateCalvingOffline(db, activity.id, {
            date,
            observation: observation || undefined,
          });
        } else if (token) {
          await updateCalvingRequest(token, activity.id, {
            date,
            observation: observation || undefined,
          });
        } else {
          throw new Error("No hay sesión ni base local para guardar offline.");
        }
      } else if (specializedType === "check") {
        if (useLocal) {
          await updatePregnancyCheckOffline(db, activity.id, {
            date,
            method,
            diagnosis,
            observation: observation || undefined,
          });
        } else if (token) {
          await updatePregnancyCheckRequest(token, activity.id, {
            date,
            method,
            diagnosis,
            observation: observation || undefined,
          });
        } else {
          throw new Error("No hay sesión ni base local para guardar offline.");
        }
      } else if (useLocal) {
        await updatePregnancyLossOffline(db, activity.id, {
          date,
          type: lossType,
          probableCause: probableCause || undefined,
          observation: observation || undefined,
        });
      } else if (token) {
        await updatePregnancyLossRequest(token, activity.id, {
          date,
          type: lossType,
          probableCause: probableCause || undefined,
          observation: observation || undefined,
        });
      } else {
        throw new Error("No hay sesión ni base local para guardar offline.");
      }
      await onSuccess();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "No se pudo guardar la corrección.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="flex max-h-[min(90vh,44rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0">
        <div className="shrink-0 border-b px-6 py-5 pr-14">
          <div className="flex items-center gap-3">
            <span className="rounded-md bg-primary/10 p-2 text-primary">
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <DialogTitle>
                <T text="Corregir registro" />
                {typeLabel ? ` · ${typeLabel}` : ""}
              </DialogTitle>
              <DialogDescription>
                {activity?.title
                  ? `${activity.title}. Solo se modifican los datos clínicos; los datos comunes se editan aparte.`
                  : translate(
                      "Solo se modifican los datos clínicos; los datos comunes se editan aparte.",
                    )}
              </DialogDescription>
            </div>
          </div>
        </div>
        <form
          onSubmit={save}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="space-y-4 overflow-y-auto px-6 py-5">
            {error && (
              <p
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
              >
                {translate(error)}
              </p>
            )}
            {isLoading && (
              <p className="text-sm text-muted-foreground">
                <T text="Cargando datos del registro..." />
              </p>
            )}
            <label className="block text-sm font-medium">
              {dateLabel} <span className="text-destructive">*</span>
              <input
                required
                type="date"
                min={
                  specializedType === "vaccination" ||
                  specializedType === "weighting" ||
                  specializedType === "breeding"
                    ? dateMinimum
                    : undefined
                }
                max={deadlineMaximum()}
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="mt-1.5 h-11 w-full rounded-md border bg-background px-3 font-normal"
              />
              <span className="mt-1 block text-xs font-normal text-muted-foreground">
                <T text="Fecha en que se realizó el procedimiento, no la de creación del registro." />
              </span>
            </label>

            {specializedType === "vaccination" && (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium">
                    <T text="Vacuna" />{" "}
                    <select
                      required
                      value={vaccineId}
                      onChange={(event) => {
                        const nextId = event.target.value;
                        setVaccineId(nextId);
                        const selected = vaccines.find(
                          (item) => item.id === nextId,
                        );
                        setAdministrationRoute(
                          selected?.administrationRoute ?? "",
                        );
                      }}
                      className="mt-1.5 h-11 w-full rounded-md border bg-background px-3 font-normal"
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
                      className="mt-1.5 h-11 w-full rounded-md border bg-background px-3 font-normal"
                      placeholder={translate("Cantidad")}
                    />
                  </label>
                  <label className="text-sm font-medium sm:col-span-2">
                    <T text="Vía de administración" />
                    <input
                      value={administrationRoute}
                      onChange={(event) =>
                        setAdministrationRoute(event.target.value)
                      }
                      className="mt-1.5 h-11 w-full rounded-md border bg-background px-3 font-normal"
                      placeholder={translate("Ej. Intramuscular")}
                    />
                    <span className="mt-1 block text-xs font-normal text-muted-foreground">
                      <T text="Se guarda en el catálogo de la vacuna (Ajustes de granja)." />
                    </span>
                  </label>
                </div>

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">
                      <T text="Animales vacunados" />
                    </h3>
                    <span className="text-xs text-muted-foreground">
                      {vaccinationAnimalIds.length} <T text="animales" />
                    </span>
                  </div>
                  <div className="max-h-56 divide-y overflow-y-auto rounded-md border">
                    {vaccinationAnimalIds.length === 0 ? (
                      <p className="p-4 text-center text-sm text-muted-foreground">
                        <T text="No hay animales en esta vacunación. Agrega al menos uno." />
                      </p>
                    ) : (
                      vaccinationAnimalIds.map((animalId) => {
                        const label = animalLabels[animalId];
                        return (
                          <div
                            key={animalId}
                            className="flex items-center gap-3 p-3 text-sm"
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block font-medium">
                                {label?.tag ?? "Animal"}
                              </span>
                              {label?.name && (
                                <span className="block truncate text-xs text-muted-foreground">
                                  {label.name}
                                </span>
                              )}
                            </span>
                            {!batchAnimalsLocked && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                className="text-destructive hover:text-destructive"
                                onClick={() => removeVaccinationAnimal(animalId)}
                                aria-label={translate("Quitar animal")}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                  {batchAnimalsLocked ? (
                    <p className="text-xs text-muted-foreground">
                      <T text="Sin conexión: puedes corregir fecha, vacuna y dosis; agregar o quitar animales requiere internet." />
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <select
                        value={addAnimalId}
                        onChange={(event) => setAddAnimalId(event.target.value)}
                        className="h-11 w-full rounded-md border bg-background px-3 text-sm"
                      >
                        <option value="">
                          <T text="Agregar animal..." />
                        </option>
                        {availableToAddVaccination.map((animal) => (
                          <option key={animal.id} value={animal.id}>
                            {animal.tag}
                            {animal.name ? ` · ${animal.name}` : ""}
                          </option>
                        ))}
                      </select>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-11 w-full"
                        disabled={!addAnimalId}
                        onClick={addVaccinationAnimal}
                      >
                        <Plus className="h-4 w-4" />
                        <T text="Agregar" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {specializedType === "weighting" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">
                    <T text="Pesos por animal" />
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    {weightRecords.length} <T text="líneas" />
                  </span>
                </div>
                <div className="max-h-56 divide-y overflow-y-auto rounded-md border">
                  {weightRecords.length === 0 ? (
                    <p className="p-4 text-center text-sm text-muted-foreground">
                      <T text="No hay animales en este pesaje. Agrega al menos uno." />
                    </p>
                  ) : (
                    weightRecords.map((record, index) => {
                      const label = animalLabels[record.animalId];
                      return (
                        <div
                          key={record.animalId}
                          className="flex items-center gap-3 p-3 text-sm"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block font-medium">
                              {label?.tag ?? "Animal"}
                            </span>
                            {label?.name && (
                              <span className="block truncate text-xs text-muted-foreground">
                                {label.name}
                              </span>
                            )}
                          </span>
                          <input
                            required
                            type="number"
                            min="0.001"
                            step="0.1"
                            value={Number.isFinite(record.weight) ? record.weight : ""}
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
                            className="h-9 w-24 rounded-md border bg-background px-2 text-right sm:w-28"
                            aria-label={translate("Peso en kg")}
                          />
                          <span className="text-muted-foreground">
                            <T text="kg" />
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => removeWeightLine(record.animalId)}
                            aria-label={translate("Quitar animal")}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      );
                    })
                  )}
                </div>
                <div className="flex flex-col gap-2">
                  <select
                    value={addAnimalId}
                    onChange={(event) => setAddAnimalId(event.target.value)}
                    className="h-11 w-full rounded-md border bg-background px-3 text-sm"
                  >
                    <option value="">
                      <T text="Agregar animal..." />
                    </option>
                    {availableToAddWeight.map((animal) => (
                      <option key={animal.id} value={animal.id}>
                        {animal.tag}
                        {animal.name ? ` · ${animal.name}` : ""}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 w-full"
                    disabled={!addAnimalId}
                    onClick={addWeightLine}
                  >
                    <Plus className="h-4 w-4" />
                    <T text="Agregar" />
                  </Button>
                </div>
              </div>
            )}

            {specializedType === "breeding" && (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium sm:col-span-2">
                    <T text="Tipo de servicio" />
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
                  <label className="text-sm font-medium sm:col-span-2">
                    <T text="Toro" />{" "}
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
                  </label>
                </div>

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">
                      <T text="Vacas del servicio" />
                    </h3>
                    <span className="text-xs text-muted-foreground">
                      {breedingMotherIds.length} <T text="vacas" />
                    </span>
                  </div>
                  <div className="max-h-56 divide-y overflow-y-auto rounded-md border">
                    {breedingMotherIds.length === 0 ? (
                      <p className="p-4 text-center text-sm text-muted-foreground">
                        <T text="No hay vacas en este servicio. Agrega al menos una." />
                      </p>
                    ) : (
                      breedingMotherIds.map((animalId) => {
                        const label = animalLabels[animalId];
                        return (
                          <div
                            key={animalId}
                            className="flex items-center gap-3 p-3 text-sm"
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block font-medium">
                                {label?.tag ?? "Animal"}
                              </span>
                              {label?.name && (
                                <span className="block truncate text-xs text-muted-foreground">
                                  {label.name}
                                </span>
                              )}
                            </span>
                            {!batchAnimalsLocked && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                className="text-destructive hover:text-destructive"
                                onClick={() => removeBreedingMother(animalId)}
                                aria-label={translate("Quitar vaca")}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                  {batchAnimalsLocked ? (
                    <p className="text-xs text-muted-foreground">
                      <T text="Sin conexión: puedes corregir fecha, toro y tipo; agregar o quitar vacas requiere internet." />
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <select
                        value={addAnimalId}
                        onChange={(event) => setAddAnimalId(event.target.value)}
                        className="h-11 w-full rounded-md border bg-background px-3 text-sm"
                      >
                        <option value="">
                          <T text="Agregar vaca..." />
                        </option>
                        {availableToAddBreeding.map((animal) => (
                          <option key={animal.id} value={animal.id}>
                            {animal.tag}
                            {animal.name ? ` · ${animal.name}` : ""}
                          </option>
                        ))}
                      </select>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-11 w-full"
                        disabled={!addAnimalId}
                        onClick={addBreedingMother}
                      >
                        <Plus className="h-4 w-4" />
                        <T text="Agregar" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {specializedType === "calving" && (
              <p className="text-sm text-muted-foreground">
                <T text="Madre:" />{" "}
                {activity?.Calving?.Breeding?.Mother?.tag ??
                  translate("No disponible")}
                {activity?.Calving?.Animals?.length
                  ? ` · ${activity.Calving.Animals.length} ternero(s)`
                  : ""}
              </p>
            )}

            {specializedType === "check" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <p className="text-sm text-muted-foreground sm:col-span-2">
                  <T text="Vaca:" />{" "}
                  {activity?.PregnancyCheck?.Breeding?.Mother?.tag ??
                    activity?.Animal?.tag ??
                    translate("No disponible")}
                  {(activity?.PregnancyCheck?.Breeding?.Mother?.name ??
                    activity?.Animal?.name) &&
                    ` · ${
                      activity?.PregnancyCheck?.Breeding?.Mother?.name ??
                      activity?.Animal?.name
                    }`}
                </p>
                <label className="text-sm font-medium">
                  <T text="Método" />
                  <select
                    value={method}
                    onChange={(event) =>
                      setMethod(event.target.value as "RECTAL" | "ULTRASOUND")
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
                      setDiagnosis(
                        event.target.value as "PREGNANT" | "NOT_PREGNANT",
                      )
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

            {specializedType === "loss" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium">
                  <T text="Tipo de pérdida" />
                  <select
                    value={lossType}
                    onChange={(event) =>
                      setLossType(
                        event.target
                          .value as (typeof LOSS_TYPES)[number]["value"],
                      )
                    }
                    className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                  >
                    {LOSS_TYPES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {translate(item.label)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-medium">
                  <T text="Causa probable" />
                  <input
                    value={probableCause}
                    onChange={(event) => setProbableCause(event.target.value)}
                    className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"
                  />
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
          </div>
          <div className="flex shrink-0 justify-end gap-2 border-t px-6 py-4">
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => onOpenChange(false)}
            >
              <T text="Cancelar" />
            </Button>
            <Button type="submit" disabled={isSaving || isLoading}>
              {isSaving
                ? translate("Guardando...")
                : translate("Guardar corrección")}
            </Button>
          </div>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
