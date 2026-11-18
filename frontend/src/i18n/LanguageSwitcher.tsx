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
      className="h-9 w-full max-w-44 rounded-md border bg-background px-2 text-sm text-foreground"
    >
      <option value="es-419">Español (Latinoamérica)</option>
      <option value="en">English</option>
    </select>
  );
}
