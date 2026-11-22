"use client";

import { useLanguage, useT } from "./LanguageProvider";
import type { AppLocale } from "@/features/farm-settings/api";

export function LanguageSwitcher() {
  const { locale, setLocale } = useLanguage();
  const t = useT();
  return (
    <select
      aria-label={t("Idioma")}
      value={locale}
      onChange={(event) => setLocale(event.target.value as AppLocale)}
      className="h-9 w-12 max-w-44 rounded-md border bg-background px-1 text-sm text-foreground sm:w-auto sm:px-2"
    >
      <option value="es-419">Español (Latinoamérica)</option>
      <option value="en">English</option>
    </select>
  );
}
