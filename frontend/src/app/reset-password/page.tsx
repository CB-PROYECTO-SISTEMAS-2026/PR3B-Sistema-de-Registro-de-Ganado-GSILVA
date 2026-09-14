"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cancelResetRequest, resetPasswordRequest } from "@/features/auth/api";
import { ApiError } from "@/lib/api/client";
import {
  STRONG_PASSWORD_HINT,
  STRONG_PASSWORD_PATTERN,
} from "@/lib/validation/password";

function ResetPasswordForm() {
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
      <p className="text-sm text-destructive">
        Este enlace no es válido. Solicita uno nuevo desde{" "}
        <Link href="/forgot-password" className="underline">
          recuperar contraseña
        </Link>
        .
      </p>
    );
  }

  if (cancelled) {
    return (
      <Card>
        <CardContent className="text-sm">
          El enlace fue cancelado. Puedes solicitar uno nuevo cuando quieras
          desde{" "}
          <Link
            href="/forgot-password"
            className="font-medium text-primary hover:underline"
          >
            recuperar contraseña
          </Link>
          .
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="newPassword">Nueva contraseña</Label>
          <Input
            id="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={8}
            pattern={STRONG_PASSWORD_PATTERN}
            title={STRONG_PASSWORD_HINT}
            required
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
          <span className="text-xs text-muted-foreground">
            {STRONG_PASSWORD_HINT}
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="confirmPassword">Confirmar nueva contraseña</Label>
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <Button type="submit" disabled={isSubmitting} className="mt-2 w-full">
          {isSubmitting ? "Guardando..." : "Restablecer contraseña"}
        </Button>
      </form>

      <Button
        type="button"
        variant="link"
        onClick={handleCancel}
        disabled={isCancelling}
        className="mt-4 w-full text-muted-foreground"
      >
        {isCancelling ? "Cancelando..." : "No fui yo, cancelar este enlace"}
      </Button>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="flex flex-1 items-center justify-center bg-background px-6 py-16 text-foreground">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-semibold tracking-tight">
          Nueva contraseña
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Define la nueva contraseña de tu cuenta.
        </p>

        <Suspense fallback={null}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}
