import { T } from "@/i18n/LanguageProvider";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { LanguageSwitcher } from "@/i18n/LanguageSwitcher";

interface AuthCardProps {
  active: "login" | "signup";
  children: ReactNode;
}

export function AuthCard({ active, children }: AuthCardProps) {
  return (
    <div className="flex flex-1 items-center justify-center bg-background px-6 py-16 text-foreground">
      <div className="w-full min-w-0 max-w-sm rounded-2xl border bg-card p-8 shadow-sm">
        <div className="mb-5 flex justify-end">
          <LanguageSwitcher />
        </div>
        <div className="flex flex-col items-center gap-2 text-center">
          <Image
            src="/logo.svg"
            alt="Registro de Ganado"
            width={160}
            height={32}
            unoptimized
            className="h-8 w-auto"
          />
          <p className="text-xs text-muted-foreground">
            <T text="Sistema de Gestión Integral de Ganado" />
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-2 rounded-lg border border-primary/30 p-1">
          <Link
            href="/login"
            className={`rounded-md px-3 py-1.5 text-center text-sm font-medium transition ${
              active === "login"
                ? "bg-primary text-primary-foreground"
                : "text-primary hover:bg-primary/10"
            }`}
          >
            <T text="Iniciar Sesión" />
          </Link>
          <Link
            href="/signup"
            className={`rounded-md px-3 py-1.5 text-center text-sm font-medium transition ${
              active === "signup"
                ? "bg-primary text-primary-foreground"
                : "text-primary hover:bg-primary/10"
            }`}
          >
            <T text="Crear cuenta" />
          </Link>
        </div>

        {children}
      </div>
    </div>
  );
}
