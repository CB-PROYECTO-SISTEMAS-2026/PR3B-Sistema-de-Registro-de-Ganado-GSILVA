"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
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
import {
  CreateNoveltyRequest,
  Novelty,
  NoveltyType,
  UpdateNoveltyRequest,
} from "../api";
import { SAFE_TEXT_REGEX, sanitizeSafeText } from "@/lib/validation/formats";

interface NoveltyDialogProps {
  open: boolean;
  novelty?: Novelty;
  onOpenChange: (open: boolean) => void;
  onSubmit: (
    data: CreateNoveltyRequest | UpdateNoveltyRequest,
  ) => Promise<void>;
  isLoading?: boolean;
}

const NOVELTY_TYPES: { value: NoveltyType; label: string }[] = [
  { value: "PATRULLAJE", label: "Patrullaje" },
  { value: "INTRUSION", label: "Intrusión" },
  { value: "INCIDENTE", label: "Incidente" },
  { value: "MANTENIMIENTO", label: "Mantenimiento" },
  { value: "OTRO", label: "Otro" },
];

export function NoveltyDialog({
  open,
  novelty,
  onOpenChange,
  onSubmit,
  isLoading = false,
}: NoveltyDialogProps) {
  const translate = useT();
  const [title, setTitle] = useState(novelty?.title || "");
  const [description, setDescription] = useState(novelty?.description || "");
  const [type, setType] = useState<NoveltyType>(novelty?.type || "PATRULLAJE");
  const [location, setLocation] = useState(novelty?.location || "");
  const [submitting, setSubmitting] = useState(false);
  const [textError, setTextError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTitle(novelty?.title || "");
      setDescription(novelty?.description || "");
      setType(novelty?.type || "PATRULLAJE");
      setLocation(novelty?.location || "");
      setTextError(null);
    }
  }, [open, novelty]);

  const handleOpenChange = (newOpen: boolean) => {
    if (!submitting) {
      onOpenChange(newOpen);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !SAFE_TEXT_REGEX.test(title) ||
      (description && !SAFE_TEXT_REGEX.test(description)) ||
      (location && !SAFE_TEXT_REGEX.test(location))
    ) {
      setTextError(
        "No uses caracteres especiales. Solo se permiten letras, números y puntuación básica.",
      );
      return;
    }
    setTextError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        title,
        description: description || undefined,
        type,
        location: location || undefined,
      });
      setTitle("");
      setDescription("");
      setType("PATRULLAJE");
      setLocation("");
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto border-border bg-card">
        <DialogHeader className="space-y-1 pr-8">
          <DialogTitle className="text-base sm:text-lg">
            {novelty ? translate("Editar novedad") : translate("Crear novedad")}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-2 sm:space-y-5">
          <div className="space-y-2">
            <Label htmlFor="title" className="text-sm text-muted-foreground">
              <T text="Título" />
            </Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => {
                setTitle(sanitizeSafeText(e.target.value));
                setTextError(null);
              }}
              placeholder={translate("Ej: Intrusos detectados en la entrada")}
              required
              maxLength={200}
              disabled={submitting || isLoading}
              className="border-border bg-background text-foreground"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="type" className="text-sm text-muted-foreground">
              <T text="Tipo" />
            </Label>
            <Select
              value={type}
              onValueChange={(v) => setType(v as NoveltyType)}
            >
              <SelectTrigger
                id="type"
                className="w-full border-border bg-background text-foreground"
              >
                <SelectValue>
                  {(value: NoveltyType | null) =>
                    value
                      ? translate(
                          NOVELTY_TYPES.find((item) => item.value === value)
                            ?.label ?? value,
                        )
                      : null
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {NOVELTY_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {translate(t.label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="location" className="text-sm text-muted-foreground">
              <T text="Ubicación (opcional)" />
            </Label>
            <Input
              id="location"
              value={location}
              onChange={(e) => {
                setLocation(sanitizeSafeText(e.target.value));
                setTextError(null);
              }}
              placeholder={translate("Ej: Corral norte, Entrada principal")}
              maxLength={200}
              disabled={submitting || isLoading}
              className="border-border bg-background text-foreground"
            />
          </div>

          <div className="space-y-2">
            <Label
              htmlFor="description"
              className="text-sm text-muted-foreground"
            >
              <T text="Descripción (opcional)" />
            </Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => {
                setDescription(sanitizeSafeText(e.target.value));
                setTextError(null);
              }}
              placeholder={translate("Detalles adicionales sobre la novedad")}
              maxLength={1000}
              rows={4}
              disabled={submitting || isLoading}
              className="border-border bg-background text-foreground"
            />
          </div>

          {textError && (
            <p className="text-sm text-destructive">{textError}</p>
          )}

          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              onClick={() => handleOpenChange(false)}
              disabled={submitting || isLoading}
            >
              <T text="Cancelar" />
            </Button>
            <Button
              type="submit"
              className="w-full sm:w-auto"
              disabled={submitting || isLoading}
            >
              {submitting || isLoading
                ? translate("Guardando...")
                : translate("Guardar")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
