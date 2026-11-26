"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { AuthCard, authStyles } from "@/components/auth/AuthCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { forgotPasswordRequest } from "@/features/auth/api";
import { ApiError } from "@/lib/api/client";

export default function ForgotPasswordPage() {
  const translate = useT();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await forgotPasswordRequest(email);
      setSent(true);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "No se pudo enviar el correo",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthCard active="forgot">
      <div className="mt-6 text-center">
        <h1 className="text-xl font-semibold tracking-tight text-[#1C2A22] dark:text-[#ecf2e6]">
          <T text="Recuperar contraseña" />
        </h1>
        <p className="mt-2 text-sm" style={{ color: authStyles.muted }}>
          <T text="Te enviaremos un enlace para crear una nueva contraseña." />
        </p>
      </div>

      {sent ? (
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-[#22C55E]/25 bg-[#22C55E]/10 px-4 py-3 text-sm text-[#1C2A22] dark:text-[#ecf2e6]">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#22C55E]" />
          <p>
            <T text="Si el correo existe en el sistema, revisa tu bandeja de entrada para continuar." />
          </p>
        </div>
      ) : (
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
                {translate("Enviando...")}
              </span>
            ) : (
              translate("Enviar enlace")
            )}
          </Button>
        </form>
      )}

      <p className="mt-6 text-center text-sm" style={{ color: authStyles.muted }}>
        <Link href="/login" className={authStyles.link}>
          <T text="Volver a iniciar sesión" />
        </Link>
      </p>
    </AuthCard>
  );
}
