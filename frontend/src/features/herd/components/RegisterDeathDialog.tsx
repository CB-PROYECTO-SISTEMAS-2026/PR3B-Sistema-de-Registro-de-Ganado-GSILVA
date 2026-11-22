"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { PowerSyncContext } from "@powersync/react";
import { Skull } from "lucide-react";
import {
  useContext,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { farmIdOf } from "@/features/auth/farm";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { registerDeath } from "../db";
import {
  BREED_LABEL,
  DEATH_CAUSE_LABEL,
  GENDER_LABEL,
  type DeathCause,
} from "../labels";
import type { Animal } from "../types";
import { formatCalendarDate } from "@/lib/utils";

interface RegisterDeathDialogProps {
  animal: Animal | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function toIsoDate(value: string | null | undefined) {
  return value ? value.slice(0, 10) : "";
}

function ageAtDeath(
  birthDate: string | null,
  deathDate: string,
  translate: (value: string) => string,
): string {
  if (!birthDate) return "—";
  const birth = new Date(`${birthDate.slice(0, 10)}T00:00:00Z`);
  const death = new Date(`${deathDate}T00:00:00Z`);
  const days = Math.round((death.getTime() - birth.getTime()) / 86_400_000);
  if (!Number.isFinite(days) || days < 0) return "—";
  const months = Math.floor(days / 30.4375);
  if (months < 1) {
    return `${days} ${days === 1 ? translate("día") : translate("días")}`;
  }
  return `${months} ${months === 1 ? translate("mes") : translate("meses")} (${days} ${translate("días")})`;
}

export function RegisterDeathDialog({
  animal,
  open,
  onOpenChange,
}: RegisterDeathDialogProps) {
  const translate = useT();
  const db = useContext(PowerSyncContext);
  const { user } = useAuth();
  const [date, setDate] = useState(todayIsoDate);
  const [cause, setCause] = useState<DeathCause | "">("");
  const [observations, setObservations] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const minDeathDate = toIsoDate(animal?.registerDate) || undefined;
  const maxDeathDate = todayIsoDate();

  const ageLabel = useMemo(
    () => (animal ? ageAtDeath(animal.birthDate, date, translate) : "—"),
    [animal, date, translate],
  );

  function reset() {
    setDate(todayIsoDate());
    setCause("");
    setObservations("");
    setError(null);
  }

  useEffect(() => {
    if (!open) return;
    const today = todayIsoDate();
    const min = toIsoDate(animal?.registerDate);
    setDate(min && today < min ? min : today);
  }, [open, animal?.registerDate]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!db || !user || !animal || !cause) return;
    const animalRegisteredOn = toIsoDate(animal.registerDate);
    if (animalRegisteredOn && date < animalRegisteredOn) {
      setError(
        "La fecha de defunción no puede ser anterior a la fecha de registro del animal.",
      );
      return;
    }
    if (date > maxDeathDate) {
      setError("La fecha de defunción no puede ser posterior a hoy.");
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      const now = new Date().toISOString();
      await registerDeath(db, {
        id: crypto.randomUUID(),
        animalId: animal.id,
        cause: DEATH_CAUSE_LABEL[cause],
        observations: observations.trim() || null,
        date,
        registerDate: now,
        lastUpdate: now,
        userId: farmIdOf(user),
      });
      onOpenChange(false);
      reset();
    } catch {
      setError("No se pudo registrar la defunción.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogPopup>
        <DialogTitle className="flex items-center gap-2">
          <Skull className="h-5 w-5 text-destructive" />
          <T text="Marcar como Fallecido" />
        </DialogTitle>
        <DialogDescription className="sr-only">
          <T text="Registrar la muerte del animal y cambiar su estado a muerto." />
        </DialogDescription>

        {animal && (
          <div className="mt-4 rounded-lg border border-border bg-muted/40 p-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">
                  <T text="Nombre:" />
                </p>
                <p className="font-medium">{animal.name || animal.tag}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">
                  <T text="Identificador:" />
                </p>
                <p className="font-medium">{animal.tag}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">
                  <T text="Sexo:" />
                </p>
                <p>{translate(GENDER_LABEL[animal.gender])}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">
                  <T text="Raza:" />
                </p>
                <p>
                  {animal.breed ? translate(BREED_LABEL[animal.breed]) : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">
                  <T text="Fecha de nacimiento:" />
                </p>
                <p>
                  {animal.birthDate
                    ? formatCalendarDate(animal.birthDate)
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">
                  <T text="Edad al morir:" />
                </p>
                <p>{ageLabel}</p>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="death-date">
              <T text="Fecha de defunción *" />
            </Label>
            <Input
              id="death-date"
              type="date"
              required
              min={minDeathDate}
              max={maxDeathDate}
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>
              <T text="Causa de muerte *" />
            </Label>
            <Select
              items={DEATH_CAUSE_LABEL}
              value={cause || null}
              onValueChange={(value) =>
                setCause((value ?? "") as DeathCause | "")
              }
              itemToStringLabel={(item) =>
                translate(DEATH_CAUSE_LABEL[item as DeathCause]) ??
                String(item ?? "")
              }
            >
              <SelectTrigger>
                <SelectValue placeholder={translate("Seleccionar causa")}>
                  {(value: DeathCause | null) =>
                    value
                      ? translate(DEATH_CAUSE_LABEL[value])
                      : translate("Seleccionar causa")
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {Object.entries(DEATH_CAUSE_LABEL).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {translate(label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="death-notes">
              <T text="Notas adicionales" />
            </Label>
            <Textarea
              id="death-notes"
              rows={3}
              value={observations}
              onChange={(event) => setObservations(event.target.value)}
              placeholder={translate("Observaciones sobre la defunción...")}
            />
          </div>

          {error && (
            <p className="text-sm text-destructive">{translate(error)}</p>
          )}

          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              <T text="Cancelar" />
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={isSubmitting || !cause}
            >
              {isSubmitting
                ? translate("Registrando...")
                : translate("Marcar como Fallecido")}
            </Button>
          </div>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
