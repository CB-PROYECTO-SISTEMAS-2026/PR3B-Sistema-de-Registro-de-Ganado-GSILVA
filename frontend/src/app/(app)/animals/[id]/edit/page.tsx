"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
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
import { useAuth } from "@/features/auth/hooks/useAuth";
import { updateAnimalRequest } from "@/features/herd/api";
import { useAnimal } from "@/features/herd/hooks/useAnimal";
import {
  BREED_LABEL,
  CATEGORY_LABEL,
  COLOR_LABEL,
  STATUS_LABEL,
} from "@/features/herd/labels";
import type {
  AnimalBreed,
  AnimalCategory,
  AnimalColor,
  AnimalGender,
  AnimalStatus,
} from "@/features/herd/types";
import { ApiError } from "@/lib/api/client";

const NONE = "none";

export default function EditAnimalPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const { token } = useAuth();
  const { animal, isLoading, notFound } = useAnimal(params.id);

  const [tag, setTag] = useState("");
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
    if (!token) return;
    setError(null);
    setIsSubmitting(true);
    try {
      await updateAnimalRequest(token, params.id, {
        tag,
        name: name || undefined,
        gender,
        category: category || undefined,
        breed: breed || undefined,
        color: color || undefined,
        status,
        birthDate: birthDate || undefined,
        observation: observation || undefined,
      });
      router.push("/animals");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo actualizar el animal");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return <div className="px-6 py-8 text-sm text-muted-foreground">Cargando...</div>;
  }

  if (notFound) {
    return <div className="px-6 py-8 text-sm text-destructive">No se encontró el animal.</div>;
  }

  return (
    <div className="mx-auto max-w-2xl px-6 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">Editar Animal</h1>

      <Card className="mt-8">
        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="tag">Identificación</Label>
                <Input
                  id="tag"
                  required
                  value={tag}
                  onChange={(event) => setTag(event.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="name">Nombre</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>Sexo</Label>
                <Select value={gender} onValueChange={(value) => setGender(value as AnimalGender)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FEMALE">Hembra</SelectItem>
                    <SelectItem value="MALE">Macho</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Categoría</Label>
                <Select
                  value={category || NONE}
                  onValueChange={(value) =>
                    setCategory(value === NONE ? "" : (value as AnimalCategory))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sin especificar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Sin especificar</SelectItem>
                    {Object.entries(CATEGORY_LABEL).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>Raza</Label>
                <Select
                  value={breed || NONE}
                  onValueChange={(value) => setBreed(value === NONE ? "" : (value as AnimalBreed))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sin especificar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Sin especificar</SelectItem>
                    {Object.entries(BREED_LABEL).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Color</Label>
                <Select
                  value={color || NONE}
                  onValueChange={(value) => setColor(value === NONE ? "" : (value as AnimalColor))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sin especificar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Sin especificar</SelectItem>
                    {Object.entries(COLOR_LABEL).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="birthDate">Fecha de Nacimiento</Label>
                <Input
                  id="birthDate"
                  type="date"
                  value={birthDate}
                  onChange={(event) => setBirthDate(event.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Estado</Label>
                <Select value={status} onValueChange={(value) => setStatus(value as AnimalStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(STATUS_LABEL).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="observation">Observaciones</Label>
              <Textarea
                id="observation"
                value={observation}
                onChange={(event) => setObservation(event.target.value)}
                rows={3}
              />
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => router.push("/animals")}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Guardando..." : "Guardar cambios"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
