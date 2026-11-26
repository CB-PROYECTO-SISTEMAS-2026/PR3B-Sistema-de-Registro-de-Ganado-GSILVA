"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
import { AuthCard, authStyles } from "@/components/auth/AuthCard";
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
      <div className="mt-6 text-center">
        <p className={authStyles.title}>
          <T text="Accede a tu cuenta" />
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email" className={authStyles.label}>
            <T text="Correo Electrónico" />
          </Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder={translate("example@gmail.com")}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={authStyles.input}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password" className={authStyles.label}>
            <T text="Contraseña" />
          </Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={`${authStyles.input} pr-10`}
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
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-[#9CA3AF] transition-colors hover:text-[#1C2A22]"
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
            className="flex items-center gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
          >
            <AlertCircle className="size-4 shrink-0" />
            <span>{translate(error)}</span>
          </div>
        )}

        <Button
          type="submit"
          disabled={isSubmitting}
          className={authStyles.button}
        >
          {isSubmitting ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 className="size-4 animate-spin" />
              {translate("Ingresando...")}
            </span>
          ) : (
            translate("Ingresar")
          )}
        </Button>

        <p className="text-center">
          <Link href="/forgot-password" className={authStyles.link}>
            <T text="¿Olvidaste tu contraseña?" />
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}
