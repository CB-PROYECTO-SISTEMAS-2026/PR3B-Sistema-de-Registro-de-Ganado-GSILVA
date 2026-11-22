"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";
import { AuthCard } from "@/components/auth/AuthCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { ApiError } from "@/lib/api/client";

export default function LoginPage() {
  const translate = useT();
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await login({ email, password });
      router.push("/dashboard");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "No se pudo iniciar sesión",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthCard active="login">
      <div className="animate-in fade-in slide-in-from-bottom-2 mt-6 text-center duration-300">
        <h1 className="text-xl font-semibold tracking-tight text-[#20382b] dark:text-[#ecf2e6]">
          <T text="Accede a tu cuenta" />
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <div className="animate-in fade-in slide-in-from-bottom-2 flex flex-col gap-1.5 duration-300 [animation-delay:75ms] fill-mode-both">
          <Label
            htmlFor="email"
            className="text-xs font-semibold text-[#20382b] dark:text-[#ecf2e6]"
          >
            <T text="Correo Electrónico" />
          </Label>
          <div className="group relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#87967b] transition-colors group-focus-within:text-[#587848] dark:text-[#788b71] dark:group-focus-within:text-[#d9ed94]" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder={translate("example@gmail.com")}
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="h-11 rounded-xl border-[#dce0d4] bg-[#fafbf7] pl-10 text-sm transition-all focus-visible:border-[#587848] focus-visible:bg-white focus-visible:ring-[#587848]/25 dark:border-[#24382b] dark:bg-[#0f1a13] dark:focus-visible:border-[#9ec468] dark:focus-visible:bg-[#15231a]"
            />
          </div>
        </div>

        <div className="animate-in fade-in slide-in-from-bottom-2 flex flex-col gap-1.5 duration-300 [animation-delay:150ms] fill-mode-both">
          <div className="flex items-center justify-between">
            <Label
              htmlFor="password"
              className="text-xs font-semibold text-[#20382b] dark:text-[#ecf2e6]"
            >
              <T text="Contraseña" />
            </Label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-[#587848] transition-colors hover:text-[#20382b] hover:underline dark:text-[#9ec468] dark:hover:text-[#d9ed94]"
            >
              <T text="¿Olvidaste tu contraseña?" />
            </Link>
          </div>
          <div className="group relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#87967b] transition-colors group-focus-within:text-[#587848] dark:text-[#788b71] dark:group-focus-within:text-[#d9ed94]" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="h-11 rounded-xl border-[#dce0d4] bg-[#fafbf7] pr-10 pl-10 text-sm transition-all focus-visible:border-[#587848] focus-visible:bg-white focus-visible:ring-[#587848]/25 dark:border-[#24382b] dark:bg-[#0f1a13] dark:focus-visible:border-[#9ec468] dark:focus-visible:bg-[#15231a]"
            />
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={
                showPassword
                  ? translate("Hide password")
                  : translate("Show password")
              }
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-[#87967b] transition-colors hover:text-[#20382b] dark:text-[#788b71] dark:hover:text-white"
            >
              {showPassword ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="animate-in fade-in zoom-in-95 flex items-center gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive duration-200"
          >
            <AlertCircle className="size-4 shrink-0" />
            <span>{translate(error)}</span>
          </div>
        )}

        <div className="animate-in fade-in slide-in-from-bottom-2 pt-1 duration-300 [animation-delay:220ms] fill-mode-both">
          <Button
            type="submit"
            disabled={isSubmitting}
            className="group h-11 w-full rounded-xl bg-[#20382b] text-sm font-semibold text-white shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#2c4c3b] hover:shadow-lg dark:bg-[#d9ed94] dark:text-[#142419] dark:hover:bg-[#e5f7ad]"
          >
            {isSubmitting ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="size-4 animate-spin" />
                {translate("Ingresando...")}
              </span>
            ) : (
              <span className="inline-flex items-center gap-2">
                {translate("Ingresar")}
                <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
              </span>
            )}
          </Button>
        </div>
      </form>
    </AuthCard>
  );
}
