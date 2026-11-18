"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { PowerSyncContext } from "@powersync/react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useContext,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { LabeledSelect } from "@/features/herd/components/LabeledSelect";
import { farmIdOf } from "@/features/auth/farm";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { isTagTaken, updateAnimal } from "@/features/herd/db";
import { useAnimal } from "@/features/herd/hooks/useAnimal";
import {
  BREED_LABEL,
  CATEGORY_LABEL,
  COLOR_LABEL,
  GENDER_LABEL,
  STATUS_LABEL,
} from "@/features/herd/labels";
import type {
  AnimalBreed,
  AnimalCategory,
  AnimalColor,
  AnimalGender,
  AnimalStatus,
} from "@/features/herd/types";
import { todayIsoDate } from "@/lib/date";
import { isValidCalendarDate } from "@/lib/validation/formats";

const EDITABLE_STATUS_LABEL = Object.fromEntries(
  Object.entries(STATUS_LABEL).filter(([value]) => value !== "DEAD"),
) as Record<Exclude<AnimalStatus, "DEAD">, string>;

export default function EditAnimalPage() {
  return (
    <Suspense
      fallback={
        <div className="px-6 py-8 text-sm text-muted-foreground">
          <T text="Cargando..." />
        </div>
      }
    >
      <EditAnimalPageInner />
    </Suspense>
  );
}

function EditAnimalPageInner() {
  const db = useContext(PowerSyncContext);
  const searchParams = useSearchParams();
  const id = searchParams.get("id") ?? "";

  if (!db) {
    return (
      <div className="px-6 py-8 text-sm text-muted-foreground">
        <T text="Cargando la base local..." />
      </div>
    );
  }

  if (!id) {
    return (
      <div className="px-6 py-8 text-sm text-destructive">
        <T text="Falta el identificador del animal." />
      </div>
    );
  }

  return <EditAnimalForm id={id} />;
}

function EditAnimalForm({ id }: { id: string }) {
  const translate = useT();
  const router = useRouter();
  const db = useContext(PowerSyncContext);
  const { animal, isLoading, notFound } = useAnimal(id);
  const { user } = useAuth();

  const [tag, setTag] = useState("");
  const [tagError, setTagError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [gender, setGender] = useState<AnimalGender>("FEMALE");
  const [category, setCategory] = useState<AnimalCategory | "">("");
  const [breed, setBreed] = useState<AnimalBreed | "">("");
  const [color, setColor] = useState<AnimalColor | "">("");
  const [status, setStatus] = useState<AnimalStatus>("ACTIVE");
  const [birthDate, setBirthDate] = useState("");
  const [observation, setObservation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!animal) return;
    setTag(animal.tag);
    setName(animal.name ?? "");
    setGender(animal.gender);
    setCategory(animal.category ?? "");
    setBreed(animal.breed ?? "");
    setColor(animal.color ?? "");
    setStatus(animal.status);
    setBirthDate(animal.birthDate ? animal.birthDate.slice(0, 10) : "");
    setObservation(animal.observation ?? "");
  }, [animal]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!db) return;
    const trimmedTag = tag.trim();
    if (!trimmedTag) {
      setTagError("La identificación del animal es obligatoria.");
      return;
    }
    setTagError(null);
    if (birthDate && !isValidCalendarDate(birthDate)) {
      setError("Ingresa una fecha de nacimiento válida.");
      return;
    }
    if (birthDate && birthDate > todayIsoDate()) {
      setError("La fecha de nacimiento no puede ser posterior a hoy.");
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      if (user && (await isTagTaken(db, farmIdOf(user), trimmedTag, id))) {
        setError("Ya existe un animal con esa identificación en tu granja");
        return;
      }
      await updateAnimal(db, id, {
        tag: trimmedTag,
        name: name || null,
        gender,
        category: category || null,
        breed: breed || null,
        color: color || null,
        status: animal?.status === "DEAD" ? "DEAD" : status,
        birthDate: birthDate || null,
        observation: observation || null,
      });
      router.push("/animals");
    } catch {
      setError("No se pudo actualizar el animal");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="px-6 py-8 text-sm text-muted-foreground">
        <T text="Cargando..." />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="px-6 py-8 text-sm text-destructive">
        <T text="No se encontró el animal." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-6 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">
        <T text="Editar Animal" />
      </h1>

      <Card className="mt-8">
        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="tag">
                  <T text="Identificación" />
                </Label>
                <Input
                  id="tag"
                  required
                  value={tag}
                  aria-invalid={Boolean(tagError)}
                  onChange={(event) => {
                    setTag(event.target.value);
                    setTagError(null);
                  }}
                />
                {tagError && (
                  <p className="text-xs text-destructive">{tagError}</p>
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="name">
                  <T text="Nombre" />
                </Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>
                  <T text="Sexo" />
                </Label>
                <Select
                  items={GENDER_LABEL}
                  value={gender}
                  onValueChange={(value) => setGender(value as AnimalGender)}
                  itemToStringLabel={(item) =>
                    translate(GENDER_LABEL[item as AnimalGender])
                  }
                >
                  <SelectTrigger>
                    <SelectValue>
                      {(value: AnimalGender | null) =>
                        value
                          ? translate(GENDER_LABEL[value])
                          : translate("Seleccionar")
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(GENDER_LABEL).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {translate(label)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>
                  <T text="Categoría" />
                </Label>
                <LabeledSelect<AnimalCategory>
                  value={category}
                  onValueChange={setCategory}
                  options={CATEGORY_LABEL}
                  emptyLabel={translate("Sin especificar")}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>
                  <T text="Raza" />
                </Label>
                <LabeledSelect<AnimalBreed>
                  value={breed}
                  onValueChange={setBreed}
                  options={BREED_LABEL}
                  emptyLabel={translate("Sin especificar")}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>
                  <T text="Color" />
                </Label>
                <LabeledSelect<AnimalColor>
                  value={color}
                  onValueChange={setColor}
                  options={COLOR_LABEL}
                  emptyLabel={translate("Sin especificar")}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="birthDate">
                  <T text="Fecha de Nacimiento" />
                </Label>
                <Input
                  id="birthDate"
                  type="date"
                  max={todayIsoDate()}
                  value={birthDate}
                  onChange={(event) => setBirthDate(event.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>
                  <T text="Estado" />
                </Label>
                {animal?.status === "DEAD" ? (
                  <Input value={STATUS_LABEL.DEAD} disabled />
                ) : (
                  <Select
                    items={EDITABLE_STATUS_LABEL}
                    value={status === "DEAD" ? "ACTIVE" : status}
                    onValueChange={(value) => setStatus(value as AnimalStatus)}
                    itemToStringLabel={(item) =>
                      EDITABLE_STATUS_LABEL[
                        item as Exclude<AnimalStatus, "DEAD">
                      ] ?? String(item ?? "")
                    }
                  >
                    <SelectTrigger>
                      <SelectValue>
                        {(value: Exclude<AnimalStatus, "DEAD"> | null) =>
                          value
                            ? EDITABLE_STATUS_LABEL[value]
                            : translate("Seleccionar")
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(EDITABLE_STATUS_LABEL).map(
                        ([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {translate(label)}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="observation">
                <T text="Observaciones" />
              </Label>
              <Textarea
                id="observation"
                value={observation}
                onChange={(event) => setObservation(event.target.value)}
                rows={3}
              />
            </div>

            {error && (
              <p className="text-sm text-destructive">{translate(error)}</p>
            )}

            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/animals")}
              >
                <T text="Cancelar" />
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? translate("Guardando...")
                  : translate("Guardar cambios")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
