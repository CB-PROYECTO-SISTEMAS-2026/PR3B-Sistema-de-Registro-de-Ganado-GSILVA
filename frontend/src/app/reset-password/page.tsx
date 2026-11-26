"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { AuthCard, authStyles } from "@/components/auth/AuthCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cancelResetRequest, resetPasswordRequest } from "@/features/auth/api";
import { ApiError } from "@/lib/api/client";
import {
  STRONG_PASSWORD_HINT,
  STRONG_PASSWORD_PATTERN,
} from "@/lib/validation/password";

function ResetPasswordForm() {
  const translate = useT();
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelled, setCancelled] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (newPassword !== confirmPassword) {
      setError("Las contraseñas no coinciden");
      return;
    }

    setIsSubmitting(true);
    try {
      await resetPasswordRequest(token, newPassword);
      router.push("/login");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo restablecer la contraseña",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCancel() {
    setError(null);
    setIsCancelling(true);
    try {
      await cancelResetRequest(token);
      setCancelled(true);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "No se pudo cancelar el enlace",
      );
    } finally {
      setIsCancelling(false);
    }
  }

  if (!token) {
    return (
      <p className="mt-6 text-center text-sm text-destructive">
        <T text="Este enlace no es válido. Solicita uno nuevo desde" />{" "}
        <Link href="/forgot-password" className={authStyles.link}>
          <T text="recuperar contraseña" />
        </Link>
        .
      </p>
    );
  }

  if (cancelled) {
    return (
      <div className="mt-6 flex items-start gap-3 rounded-xl border border-[#22C55E]/25 bg-[#22C55E]/10 px-4 py-3 text-sm text-[#1C2A22] dark:text-[#ecf2e6]">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#22C55E]" />
        <p>
          <T text="El enlace fue cancelado. Puedes solicitar uno nuevo cuando quieras desde" />{" "}
          <Link href="/forgot-password" className={authStyles.link}>
            <T text="recuperar contraseña" />
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="newPassword" className={authStyles.label}>
            <T text="Nueva contraseña" />
          </Label>
          <Input
            id="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={8}
            pattern={STRONG_PASSWORD_PATTERN}
            title={translate(STRONG_PASSWORD_HINT)}
            required
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            className={authStyles.input}
          />
          <span className="text-[11px] leading-relaxed" style={{ color: authStyles.muted }}>
            {translate(STRONG_PASSWORD_HINT)}
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="confirmPassword" className={authStyles.label}>
            <T text="Confirmar nueva contraseña" />
          </Label>
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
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
              {translate("Guardando...")}
            </span>
          ) : (
            translate("Restablecer contraseña")
          )}
        </Button>
      </form>

      <Button
        type="button"
        variant="link"
        onClick={handleCancel}
        disabled={isCancelling}
        className="mt-4 w-full text-[#6B7280] hover:text-[#22C55E]"
      >
        {isCancelling
          ? translate("Cancelando...")
          : translate("No fui yo, cancelar este enlace")}
      </Button>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthCard active="forgot">
      <div className="mt-6 text-center">
        <h1 className="text-xl font-semibold tracking-tight text-[#1C2A22] dark:text-[#ecf2e6]">
          <T text="Nueva contraseña" />
        </h1>
        <p className="mt-2 text-sm" style={{ color: authStyles.muted }}>
          <T text="Define la nueva contraseña de tu cuenta." />
        </p>
      </div>

      <Suspense fallback={null}>
        <ResetPasswordForm />
      </Suspense>
    </AuthCard>
  );
}
