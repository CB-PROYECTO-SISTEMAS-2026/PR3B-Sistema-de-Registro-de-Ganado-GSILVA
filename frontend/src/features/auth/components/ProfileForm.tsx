"use client";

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
  WORKER: "Técnico",
  VETERINARIAN: "Veterinario",
  PARTNER: "Socio",
};

export function ProfileForm() {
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
        err instanceof ApiError ? err.message : "No se pudo actualizar el perfil",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="firstName">Nombre</Label>
            <Input
              id="firstName"
              required
              minLength={2}
              maxLength={50}
              pattern={NAME_PATTERN}
              title={NAME_HINT}
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="secondName">Segundo nombre (opcional)</Label>
            <Input
              id="secondName"
              maxLength={50}
              pattern={NAME_PATTERN}
              title={NAME_HINT}
              value={secondName}
              onChange={(event) => setSecondName(event.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="lastName">Apellido</Label>
            <Input
              id="lastName"
              required
              minLength={2}
              maxLength={50}
              pattern={NAME_PATTERN}
              title={NAME_HINT}
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">Correo electrónico</Label>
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
              <Label htmlFor="profilePassword">Contraseña actual</Label>
              <Input
                id="profilePassword"
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
              <span className="text-xs text-muted-foreground">
                Necesaria para cambiar el correo.
              </span>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="role">Rol</Label>
            <Input
              id="role"
              disabled
              value={user ? (ROLE_LABEL[user.role] ?? user.role) : ""}
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
          {success && (
            <p className="text-sm text-success-foreground">
              Perfil actualizado correctamente.
            </p>
          )}

          <Button type="submit" disabled={isSubmitting} className="mt-2 w-full">
            {isSubmitting ? "Guardando..." : "Guardar perfil"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
