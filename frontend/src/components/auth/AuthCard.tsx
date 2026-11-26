"use client";

import { T, useLanguage } from "@/i18n/LanguageProvider";
import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { LanguageSwitcher } from "@/i18n/LanguageSwitcher";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { ArreoCowMark } from "@/components/ui/ArreoLogo";
import { ArrowLeft, Mail, UserPlus } from "lucide-react";

const GREEN = "#22C55E";

interface AuthCardProps {
  active: "login" | "signup" | "forgot";
  children: ReactNode;
}

export function AuthCard({ active, children }: AuthCardProps) {
  const { locale } = useLanguage();
  const t = (es: string, en: string) => (locale === "en" ? en : es);
  const showTabs = active === "login" || active === "signup";

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prevHtml = html.style.overflow;
    const prevBody = body.style.overflow;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    return () => {
      html.style.overflow = prevHtml;
      body.style.overflow = prevBody;
    };
  }, []);

  return (
    <div className="relative flex h-dvh max-h-dvh flex-1 flex-col items-center justify-center overflow-y-auto overscroll-none bg-[#F2F1EC] px-4 py-6 text-[#1C2A22] transition-colors duration-500 [scrollbar-width:none] sm:px-6 sm:py-10 dark:bg-[#0b130e] dark:text-[#ecf2e6] [&::-webkit-scrollbar]:hidden">
      <div className="relative z-10 my-auto w-full max-w-md">
        <div className="mb-4 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="group inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#6B7280] transition-colors hover:bg-black/5 hover:text-[#1C2A22] dark:text-[#98a892] dark:hover:bg-white/5 dark:hover:text-[#ecf2e6]"
          >
            <ArrowLeft className="size-4 transition-transform duration-200 group-hover:-translate-x-1" />
            <span>{t("Volver al inicio", "Back to home")}</span>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <LanguageSwitcher />
          </div>
        </div>

        <div className="rounded-3xl bg-white p-6 shadow-[0_12px_40px_rgba(28,42,34,0.08)] transition-colors duration-500 sm:p-8 dark:bg-[#142118] dark:shadow-black/40">
          <div className="flex flex-col items-center gap-2 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 transition-transform duration-300 hover:-translate-y-0.5"
            >
              <ArreoCowMark className="size-8 text-[#22C55E]" />
              <span className="text-2xl font-bold tracking-tight text-[#1C2A22] dark:text-[#ecf2e6]">
                Arreo
              </span>
            </Link>
            <p className="text-sm text-[#6B7280] dark:text-[#98a892]">
              <T text="Sistema de Gestión Integral de Ganado" />
            </p>
          </div>

          {showTabs && (
            <div className="relative mt-6 grid grid-cols-2 rounded-full bg-[#EDF4F1] p-1 dark:bg-[#1a2820]">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-[#22C55E] shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{
                  transform:
                    active === "signup"
                      ? "translateX(calc(100% + 4px))"
                      : "translateX(0)",
                }}
              />
              <Link
                href="/login"
                className={`relative z-10 inline-flex items-center justify-center gap-2 rounded-full px-3 py-2.5 text-center text-xs font-semibold transition-colors duration-300 sm:text-sm ${
                  active === "login"
                    ? "text-white"
                    : "text-[#6B7280] hover:text-[#1C2A22] dark:text-[#98a892] dark:hover:text-[#ecf2e6]"
                }`}
              >
                <Mail className="size-3.5 shrink-0" />
                <T text="Iniciar Sesión" />
              </Link>
              <Link
                href="/signup"
                className={`relative z-10 inline-flex items-center justify-center gap-2 rounded-full px-3 py-2.5 text-center text-xs font-semibold transition-colors duration-300 sm:text-sm ${
                  active === "signup"
                    ? "text-white"
                    : "text-[#6B7280] hover:text-[#1C2A22] dark:text-[#98a892] dark:hover:text-[#ecf2e6]"
                }`}
              >
                <UserPlus className="size-3.5 shrink-0" />
                <T text="Crear cuenta" />
              </Link>
            </div>
          )}

          <div
            key={active}
            className="animate-in fade-in slide-in-from-bottom-1 fill-mode-both duration-300 ease-out"
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

export const authStyles = {
  green: GREEN,
  muted: "#6B7280",
  input:
    "h-11 rounded-xl border-[#E5E2DB] bg-[#F2F1EC] text-sm text-[#1C2A22] placeholder:text-[#9CA3AF] transition-all duration-200 focus-visible:border-[#22C55E] focus-visible:bg-white focus-visible:ring-[#22C55E]/25 dark:border-[#24382b] dark:bg-[#0f1a13] dark:text-[#ecf2e6] dark:placeholder:text-[#6B7280] dark:focus-visible:border-[#22C55E] dark:focus-visible:bg-[#15231a]",
  label: "text-sm font-semibold text-[#1C2A22] dark:text-[#ecf2e6]",
  button:
    "h-11 w-full rounded-xl bg-[#22C55E] text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#16A34A] hover:shadow-md disabled:opacity-60 dark:bg-[#22C55E] dark:text-white dark:hover:bg-[#16A34A]",
  link: "text-sm font-medium text-[#22C55E] underline underline-offset-2 transition-colors hover:text-[#16A34A]",
  title: "text-sm text-[#9CA3AF] dark:text-[#98a892]",
};
