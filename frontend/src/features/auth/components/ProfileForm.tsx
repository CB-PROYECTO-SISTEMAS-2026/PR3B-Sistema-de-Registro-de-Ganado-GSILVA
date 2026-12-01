"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { ApiError } from "@/lib/api/client";

const NAME_PATTERN = "[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' \\-]+";
const NAME_HINT = "Solo se permiten letras";

const ROLE_LABEL: Record<string, string> = {
  OWNER: "Administrador",
  WORKER: "Trabajador",
  VETERINARIAN: "Trabajador",
  PARTNER: "Socio",
};

export function ProfileForm() {
  const translate = useT();
  const { user, updateProfile } = useAuth();
  const [firstName, setFirstName] = useState("");
  const [secondName, setSecondName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFirstName(user.firstName);
    setSecondName(user.secondName ?? "");
    setLastName(user.lastName);
    setEmail(user.email);
  }, [user]);

  const emailChanged = Boolean(user) && email.trim() !== user?.email;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(false);
    setIsSubmitting(true);
    try {
      await updateProfile({
        firstName,
        secondName: secondName || undefined,
        lastName,
        email,
        currentPassword: emailChanged ? currentPassword : undefined,
      });
      setCurrentPassword("");
      setSuccess(true);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo actualizar el perfil",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="py-0 shadow-sm">
      <CardContent className="p-3 sm:p-5 md:p-6">
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2 sm:gap-5">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="firstName">
              <T text="Nombre" />
            </Label>
            <Input
              id="firstName"
              required
              minLength={2}
              maxLength={50}
              pattern={NAME_PATTERN}
              title={translate(NAME_HINT)}
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="secondName">
              <T text="Segundo nombre (opcional)" />
            </Label>
            <Input
              id="secondName"
              maxLength={50}
              pattern={NAME_PATTERN}
              title={translate(NAME_HINT)}
              value={secondName}
              onChange={(event) => setSecondName(event.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="lastName">
              <T text="Apellido" />
            </Label>
            <Input
              id="lastName"
              required
              minLength={2}
              maxLength={50}
              pattern={NAME_PATTERN}
              title={translate(NAME_HINT)}
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">
              <T text="Correo electrónico" />
            </Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>

          {emailChanged && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="profilePassword">
                <T text="Contraseña actual" />
              </Label>
              <Input
                id="profilePassword"
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
              <span className="text-xs text-muted-foreground">
                <T text="Necesaria para cambiar el correo." />
              </span>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="role">
              <T text="Rol" />
            </Label>
            <Input
              id="role"
              disabled
              value={user ? translate(ROLE_LABEL[user.role] ?? user.role) : ""}
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive sm:col-span-2"
            >
              {translate(error)}
            </p>
          )}
          {success && (
            <p
              role="status"
              className="rounded-lg bg-success p-3 text-sm text-success-foreground sm:col-span-2"
            >
              <T text="Perfil actualizado correctamente." />
            </p>
          )}

          <Button
            type="submit"
            disabled={isSubmitting}
            className="mt-1 w-full sm:col-span-2 sm:w-auto sm:justify-self-end"
          >
            {isSubmitting
              ? translate("Guardando...")
              : translate("Guardar perfil")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
