"use client";

import { Languages } from "lucide-react";
import { cn } from "cn";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AppLocale } from "@/features/farm-settings/api";
import { useLanguage, useT } from "./LanguageProvider";

const LOCALE_OPTIONS: { value: AppLocale; code: string; label: string }[] = [
  { value: "es-419", code: "ES", label: "Español" },
  { value: "en", code: "EN", label: "Inglés" },
];

type LanguageSwitcherProps = {
  /** compact = ES/EN in navbar; menu = full labels for user dropdown */
  variant?: "compact" | "menu";
  className?: string;
};

export function LanguageSwitcher({
  variant = "compact",
  className,
}: LanguageSwitcherProps) {
  const { locale, setLocale } = useLanguage();
  const t = useT();

  if (variant === "menu") {
    return (
      <div className={cn("space-y-2", className)}>
        <div className="flex items-center gap-2 px-0.5 text-xs font-medium text-muted-foreground">
          <Languages className="size-3.5 shrink-0" aria-hidden />
          <span>{t("Idioma")}</span>
        </div>
        <div
          role="group"
          aria-label={t("Idioma")}
          className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted/40 p-1"
        >
          {LOCALE_OPTIONS.map((option) => {
            const selected = locale === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() => setLocale(option.value)}
                className={cn(
                  "rounded-md px-2 py-2 text-sm font-medium transition-colors",
                  selected
                    ? "bg-background text-foreground shadow-sm ring-1 ring-foreground/10"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <Select
      value={locale}
      onValueChange={(value) => {
        if (value === "en" || value === "es-419") {
          setLocale(value as AppLocale);
        }
      }}
    >
      <SelectTrigger
        aria-label={t("Idioma")}
        size="sm"
        className={cn(
          "h-9 min-w-14 border-border bg-background px-2 font-medium text-foreground",
          className,
        )}
      >
        <SelectValue>
          {(value: AppLocale | null) => (value === "en" ? "EN" : "ES")}
        </SelectValue>
      </SelectTrigger>
      <SelectContent align="end" alignItemWithTrigger={false} className="min-w-36">
        {LOCALE_OPTIONS.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
