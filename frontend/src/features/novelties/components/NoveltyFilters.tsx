"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SearchField } from "@/components/list/ClientListControls";
import { NoveltyType } from "../api";

interface NoveltyFiltersProps {
  type?: NoveltyType;
  onTypeChange?: (type: NoveltyType | undefined) => void;
  from?: string;
  onFromChange?: (date: string | undefined) => void;
  to?: string;
  onToChange?: (date: string | undefined) => void;
  search?: string;
  onSearchChange?: (value: string) => void;
  onReset?: () => void;
}

const NOVELTY_TYPES: { value: NoveltyType; label: string }[] = [
  { value: "PATRULLAJE", label: "Patrullaje" },
  { value: "INTRUSION", label: "Intrusión" },
  { value: "INCIDENTE", label: "Incidente" },
  { value: "MANTENIMIENTO", label: "Mantenimiento" },
  { value: "OTRO", label: "Otro" },
];

export function NoveltyFilters({
  type,
  onTypeChange,
  from,
  onFromChange,
  to,
  onToChange,
  search = "",
  onSearchChange,
  onReset,
}: NoveltyFiltersProps) {
  const translate = useT();
  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-3 sm:space-y-5 sm:p-5">
      <h3 className="text-xs font-semibold text-foreground sm:text-sm">
        <T text="Filtros" />
      </h3>

      <SearchField
        value={search}
        onChange={(value) => onSearchChange?.(value)}
        placeholder={translate("Buscar novedades...")}
        aria-label={translate("Buscar por título, descripción o ubicación")}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <div className="space-y-2">
          <Label
            htmlFor="filter-type"
            className="text-xs text-muted-foreground"
          >
            <T text="Tipo" />
          </Label>
          <Select
            value={type || ""}
            onValueChange={(v) =>
              onTypeChange?.((v as NoveltyType) || undefined)
            }
          >
            <SelectTrigger
              id="filter-type"
              className="w-full border-border bg-background text-sm text-foreground"
            >
              <SelectValue placeholder={translate("Todos")}>
                {(value: NoveltyType | "" | null) =>
                  value
                    ? translate(
                        NOVELTY_TYPES.find((item) => item.value === value)
                          ?.label ?? value,
                      )
                    : translate("Todos")
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">
                <T text="Todos" />
              </SelectItem>
              {NOVELTY_TYPES.map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {translate(t.label)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-0 space-y-2">
          <Label
            htmlFor="filter-from"
            className="text-xs text-muted-foreground"
          >
            <T text="Desde" />
          </Label>
          <Input
            id="filter-from"
            type="date"
            value={from || ""}
            onChange={(e) => onFromChange?.(e.target.value || undefined)}
            className="block w-full min-w-0 max-w-full appearance-none border-border bg-background text-sm text-foreground [&::-webkit-date-and-time-value]:min-w-0 [&::-webkit-date-and-time-value]:text-left"
          />
        </div>

        <div className="min-w-0 space-y-2">
          <Label htmlFor="filter-to" className="text-xs text-muted-foreground">
            <T text="Hasta" />
          </Label>
          <Input
            id="filter-to"
            type="date"
            value={to || ""}
            onChange={(e) => onToChange?.(e.target.value || undefined)}
            className="block w-full min-w-0 max-w-full appearance-none border-border bg-background text-sm text-foreground [&::-webkit-date-and-time-value]:min-w-0 [&::-webkit-date-and-time-value]:text-left"
          />
        </div>

        <div className="space-y-2">
          <Label className="hidden text-xs sm:invisible sm:block">
            <T text="Acciones" />
          </Label>
          <Button
            variant="outline"
            size="sm"
            onClick={onReset}
            className="h-9 w-full border-border"
          >
            <T text="Limpiar" />
          </Button>
        </div>
      </div>
    </div>
  );
}
