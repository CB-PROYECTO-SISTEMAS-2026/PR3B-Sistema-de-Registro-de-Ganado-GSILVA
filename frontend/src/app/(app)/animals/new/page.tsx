"use client";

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
import { useAuth } from "@/features/auth/hooks/useAuth";
import { createAnimalRequest } from "@/features/herd/api";
import { insertAnimal } from "@/features/herd/db";
import { BREED_LABEL, CATEGORY_LABEL, COLOR_LABEL } from "@/features/herd/labels";
import type {
  AnimalBreed,
  AnimalCategory,
  AnimalColor,
  AnimalGender,
} from "@/features/herd/types";
import { ApiError } from "@/lib/api/client";

const NONE = "none";

export default function NewAnimalPage() {
  const router = useRouter();
  const db = useContext(PowerSyncContext);
  const { token, user } = useAuth();

  const [tag, setTag] = useState("");
  const [name, setName] = useState("");
  const [gender, setGender] = useState<AnimalGender>("FEMALE");
  const [category, setCategory] = useState<AnimalCategory | "">("");
  const [breed, setBreed] = useState<AnimalBreed | "">("");
  const [color, setColor] = useState<AnimalColor | "">("");
  const [birthDate, setBirthDate] = useState("");
  const [observation, setObservation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!token || !user) return;
    setError(null);
    setIsSubmitting(true);
    try {
      const now = new Date().toISOString();
      const payload = {
        tag,
        name: name || undefined,
        gender,
        category: category || undefined,
        breed: breed || undefined,
        color: color || undefined,
        birthDate: birthDate || undefined,
        observation: observation || undefined,
      };

      if (db) {
        await insertAnimal(db, {
          id: crypto.randomUUID(),
          tag,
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
          userId: user.id,
          currentCorralId: null,
        });
      } else {
        await createAnimalRequest(token, payload);
      }
      router.push("/animals");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo crear el animal");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-6 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">Agregar Animal</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Registra un nuevo animal en tu hato.
      </p>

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
                {isSubmitting ? "Guardando..." : "Guardar"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
