"use client";

import { useState, type FormEvent } from "react";
import { LockKeyhole, Loader2, CheckCircle2 } from "lucide-react";
import { T, useT } from "@/i18n/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePasswordRequest } from "@/features/auth/api";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { ApiError } from "@/lib/api/client";
import {
  STRONG_PASSWORD_HINT,
  STRONG_PASSWORD_PATTERN,
} from "@/lib/validation/password";

export function ChangePasswordForm() {
  const translate = useT();
  const { token } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(false);

    if (newPassword !== confirmPassword) {
      setError("Las contraseñas nuevas no coinciden");
      return;
    }
    if (!token || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await changePasswordRequest(token, { currentPassword, newPassword });
      setSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo actualizar la contraseña",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="py-0 shadow-sm">
      <CardContent className="p-3 sm:p-5 md:p-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="currentPassword">
              <T text="Contraseña actual" />
            </Label>
            <Input
              id="currentPassword"
              type="password"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="newPassword">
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
            />
            <span className="text-xs text-muted-foreground">
              {translate(STRONG_PASSWORD_HINT)}
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="confirmPassword">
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
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
            >
              {translate(error)}
            </p>
          )}
          {success && (
            <p
              role="status"
              className="flex items-center gap-2 rounded-lg bg-success p-3 text-sm text-success-foreground"
            >
              <CheckCircle2 className="size-4 shrink-0" />
              <T text="Contraseña actualizada correctamente." />
            </p>
          )}

          <Button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 w-full sm:w-auto sm:self-end"
          >
            {isSubmitting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <LockKeyhole className="size-4" />
            )}
            {isSubmitting
              ? translate("Guardando...")
              : translate("Actualizar contraseña")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
