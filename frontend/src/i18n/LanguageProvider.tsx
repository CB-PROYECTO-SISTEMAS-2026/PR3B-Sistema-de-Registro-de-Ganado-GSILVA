"use client";

import { NextIntlClientProvider, useTranslations } from "next-intl";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { getFarmSettings, type AppLocale } from "@/features/farm-settings/api";
import { en, es, messageKeys } from "./messages";

const LanguageContext = createContext<{
  locale: AppLocale;
  setLocale: (locale: AppLocale) => void;
} | null>(null);

export function LanguageProvider({
  children,
  initialLocale,
}: {
  children: ReactNode;
  initialLocale: AppLocale;
}) {
  const { token, user } = useAuth();
  const [locale, updateLocale] = useState<AppLocale>(initialLocale);
  const setLocale = useCallback((next: AppLocale) => {
    updateLocale(next);
    document.cookie = `arreo-locale=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
    document.documentElement.lang = next;
  }, []);

  useEffect(() => {
    const saved = document.cookie
      .split("; ")
      .find((entry) => entry.startsWith("arreo-locale="))
      ?.split("=")[1];
    if (saved === "en" || saved === "es-419") setLocale(saved);
  }, [setLocale]);

  const userId = user?.id;
  useEffect(() => {
    if (!token || !userId) return;
    let cancelled = false;
    void getFarmSettings(token)
      .then((settings) => {
        if (!cancelled) setLocale(settings.defaultLocale);
      })
      .catch(() => {
        /* Retain the current language when settings cannot be loaded. */
      });
    return () => {
      cancelled = true;
    };
  }, [token, userId, setLocale]);

  return (
    <LanguageContext.Provider value={{ locale, setLocale }}>
      <NextIntlClientProvider
        locale={locale}
        messages={locale === "en" ? en : es}
        timeZone="America/La_Paz"
      >
        {children}
      </NextIntlClientProvider>
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("LanguageProvider is required");
  return value;
}

export function useT() {
  const translate = useTranslations();
  return useCallback(
    (value: string | null | undefined) => {
      const text = value ?? "";
      const key = Object.hasOwn(messageKeys, text)
        ? messageKeys[text]
        : undefined;
      return key ? translate(key) : text;
    },
    [translate],
  );
}

export function T({ text }: { text: string }) {
  const translate = useT();
  return translate(text);
}
