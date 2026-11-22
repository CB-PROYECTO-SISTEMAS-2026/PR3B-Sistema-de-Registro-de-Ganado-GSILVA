"use client";

import { T, useLanguage } from "@/i18n/LanguageProvider";
import Link from "next/link";
import type { ReactNode } from "react";
import { LanguageSwitcher } from "@/i18n/LanguageSwitcher";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { ArreoLogo } from "@/components/ui/ArreoLogo";
import { ArrowLeft } from "lucide-react";

interface AuthCardProps {
  active: "login" | "signup";
  children: ReactNode;
}

export function AuthCard({ active, children }: AuthCardProps) {
  const { locale } = useLanguage();
  const t = (es: string, en: string) => (locale === "en" ? en : es);

  return (
    <div className="relative flex min-h-screen flex-1 flex-col items-center justify-center overflow-hidden bg-[#f8f8f2] px-4 py-10 text-[#20382b] transition-colors duration-300 sm:px-6 sm:py-16 dark:bg-[#0b130e] dark:text-[#ecf2e6]">
      {/* Ambient decorative background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-28 left-1/2 size-96 -translate-x-1/2 rounded-full bg-[#d9ed94]/30 blur-3xl motion-safe:animate-pulse dark:bg-[#9ec468]/10" />
        <div className="absolute -bottom-24 left-1/4 size-80 rounded-full bg-[#587848]/10 blur-3xl dark:bg-[#d9ed94]/5" />
      </div>

      <div className="relative z-10 w-full max-w-md">
        {/* Top bar above card */}
        <div className="animate-in fade-in slide-in-from-top-3 mb-4 flex items-center justify-between gap-3 duration-500">
          <Link
            href="/"
            className="group inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#4a594b] transition-colors hover:bg-[#20382b]/5 hover:text-[#20382b] dark:text-[#b8c7b0] dark:hover:bg-white/5 dark:hover:text-white"
          >
            <ArrowLeft className="size-4 transition-transform duration-200 group-hover:-translate-x-1" />
            <span>{t("Volver al inicio", "Back to home")}</span>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <LanguageSwitcher />
          </div>
        </div>

        {/* Centered Auth Card */}
        <div className="animate-in fade-in zoom-in-95 slide-in-from-bottom-5 relative overflow-hidden rounded-3xl border border-[#dce0d4] bg-white/95 p-6 shadow-2xl shadow-[#20382b]/8 backdrop-blur-xl duration-500 sm:p-8 dark:border-[#24382b] dark:bg-[#142118]/95 dark:shadow-black/50">
          {/* Top gradient accent bar */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#587848] via-[#8db45d] to-[#d9ed94]"
          />

          {/* Brand Header */}
          <div className="flex flex-col items-center gap-2 text-center">
            <Link
              href="/"
              className="group inline-flex items-center justify-center transition-transform duration-300 hover:-translate-y-0.5"
            >
              <ArreoLogo
                variant="stacked"
                className="h-14 w-auto text-[#20382b] sm:h-16 dark:text-[#ecf2e6]"
              />
            </Link>
            <p className="text-xs text-[#657063] dark:text-[#98a892]">
              <T text="Sistema de Gestión Integral de Ganado" />
            </p>
          </div>

          {/* Segmented Login / Signup Switcher */}
          <div className="mt-6 grid grid-cols-2 gap-1.5 rounded-xl border border-[#dce0d4] bg-[#f0f2e9] p-1.5 dark:border-[#24382b] dark:bg-[#0e1811]">
            <Link
              href="/login"
              className={`rounded-lg px-3 py-2 text-center text-xs font-semibold transition-all duration-200 sm:text-sm ${
                active === "login"
                  ? "bg-[#20382b] text-white shadow-sm dark:bg-[#d9ed94] dark:text-[#142419]"
                  : "text-[#4a594b] hover:bg-white/60 hover:text-[#20382b] dark:text-[#b8c7b0] dark:hover:bg-white/5 dark:hover:text-white"
              }`}
            >
              <T text="Iniciar Sesión" />
            </Link>
            <Link
              href="/signup"
              className={`rounded-lg px-3 py-2 text-center text-xs font-semibold transition-all duration-200 sm:text-sm ${
                active === "signup"
                  ? "bg-[#20382b] text-white shadow-sm dark:bg-[#d9ed94] dark:text-[#142419]"
                  : "text-[#4a594b] hover:bg-white/60 hover:text-[#20382b] dark:text-[#b8c7b0] dark:hover:bg-white/5 dark:hover:text-white"
              }`}
            >
              <T text="Crear cuenta" />
            </Link>
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}
