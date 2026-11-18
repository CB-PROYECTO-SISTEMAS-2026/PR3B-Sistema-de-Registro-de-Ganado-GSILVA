"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { useRouter } from "next/navigation";
import { useContext, useState, type FormEvent } from "react";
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
import { PowerSyncContext } from "@powersync/react";
import { farmIdOf } from "@/features/auth/farm";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { usePlanLimits } from "@/features/billing/hooks/usePlanLimits";
import { createAnimalRequest } from "@/features/herd/api";
import { useCorrals } from "@/features/corrals/hooks/useCorrals";
import { CorralSelect } from "@/features/herd/components/CorralSelect";
import { LabeledSelect } from "@/features/herd/components/LabeledSelect";
import { insertAnimal, isTagTaken } from "@/features/herd/db";
import {
  BREED_LABEL,
  CATEGORY_LABEL,
  COLOR_LABEL,
  GENDER_LABEL,
} from "@/features/herd/labels";
import { todayIsoDate } from "@/lib/date";
import { isValidCalendarDate } from "@/lib/validation/formats";
import type {
  AnimalBreed,
  AnimalCategory,
  AnimalColor,
  AnimalGender,
} from "@/features/herd/types";
import { ApiError } from "@/lib/api/client";

export default function NewAnimalPage() {
  const translate = useT();
  const router = useRouter();
  const db = useContext(PowerSyncContext);
  const { token, user } = useAuth();
  const { check: checkLimit } = usePlanLimits();

  const [tag, setTag] = useState("");
  const [tagError, setTagError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [gender, setGender] = useState<AnimalGender>("FEMALE");
  const [category, setCategory] = useState<AnimalCategory | "">("");
  const [breed, setBreed] = useState<AnimalBreed | "">("");
  const [color, setColor] = useState<AnimalColor | "">("");
  const [birthDate, setBirthDate] = useState("");
  const [observation, setObservation] = useState("");
  const [corralId, setCorralId] = useState("");
  const { list: corralList } = useCorrals();
  const corrals = (corralList?.items ?? []).filter(
    (corral) => corral.status === "ACTIVE",
  );
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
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
    const selectedCorral = corrals.find((corral) => corral.id === corralId);
    if (selectedCorral && selectedCorral.capacidadDisponible <= 0) {
      setError(
        `El corral "${selectedCorral.name}" está lleno (${selectedCorral.animalesActuales}/${selectedCorral.capacity} animales).`,
      );
      return;
    }
    if (birthDate && birthDate > todayIsoDate()) {
      setError("La fecha de nacimiento no puede ser posterior a hoy.");
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      const planLimit = await checkLimit("animals");
      if (!planLimit.allowed) {
        setError(planLimit.message);
        return;
      }
      const now = new Date().toISOString();
      const payload = {
        tag: trimmedTag,
        name: name || undefined,
        gender,
        category: category || undefined,
        breed: breed || undefined,
        color: color || undefined,
        birthDate: birthDate || undefined,
        observation: observation || undefined,
        currentCorralId: corralId || undefined,
      };

      if (db) {
        if (await isTagTaken(db, farmIdOf(user), trimmedTag)) {
          setError("Ya existe un animal con esa identificación en tu granja");
          return;
        }
        await insertAnimal(db, {
          id: crypto.randomUUID(),
          tag: trimmedTag,
          name: name || null,
          gender,
          color: color || null,
          category: category || null,
          breed: breed || null,
          birthDate: birthDate || null,
          observation: observation || null,
          status: "ACTIVE",
          registerDate: now,
          updateDate: now,
          userId: farmIdOf(user),
          currentCorralId: corralId || null,
        });
      } else if (token) {
        await createAnimalRequest(token, payload);
      } else {
        setError(
          "Sin conexión y sin base local. Reintenta cuando vuelva la señal.",
        );
        return;
      }
      router.push("/animals");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "No se pudo crear el animal",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-6 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">
        <T text="Agregar Animal" />
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        <T text="Registra un nuevo animal en tu hato." />
      </p>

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

            <div className="flex flex-col gap-1.5">
              <Label>
                <T text="Corral" />
              </Label>
              <CorralSelect
                corrals={corrals}
                value={corralId}
                onValueChange={setCorralId}
                triggerClassName="w-full"
              />
              <span className="text-xs text-muted-foreground">
                <T text="Los corrales llenos no se pueden seleccionar." />
              </span>
            </div>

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
                  : translate("Guardar")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
