"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthCard } from "@/components/auth/AuthCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { ApiError } from "@/lib/api/client";
import {
  STRONG_PASSWORD_HINT,
  STRONG_PASSWORD_PATTERN,
} from "@/lib/validation/password";
import { NAME_REGEX } from "@/lib/validation/formats";

export default function SignupPage() {
  const translate = useT();
  const router = useRouter();
  const { signup } = useAuth();
  const [firstName, setFirstName] = useState("");
  const [secondName, setSecondName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [nameErrors, setNameErrors] = useState<{
    firstName?: string;
    secondName?: string;
    lastName?: string;
  }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const trimmedFirstName = firstName.trim();
    const trimmedSecondName = secondName.trim();
    const trimmedLastName = lastName.trim();
    const nextNameErrors: typeof nameErrors = {};
    if (trimmedFirstName.length < 2 || !NAME_REGEX.test(trimmedFirstName)) {
      nextNameErrors.firstName =
        "Ingresa un nombre válido con letras, espacios, guiones o apóstrofos.";
    }
    if (trimmedSecondName && !NAME_REGEX.test(trimmedSecondName)) {
      nextNameErrors.secondName =
        "El segundo nombre solo puede contener letras, espacios, guiones o apóstrofos.";
    }
    if (trimmedLastName.length < 2 || !NAME_REGEX.test(trimmedLastName)) {
      nextNameErrors.lastName =
        "Ingresa un apellido válido con letras, espacios, guiones o apóstrofos.";
    }
    setNameErrors(nextNameErrors);
    if (Object.keys(nextNameErrors).length > 0) return;

    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden");
      return;
    }
    if (!new RegExp(STRONG_PASSWORD_PATTERN).test(password)) {
      setError(STRONG_PASSWORD_HINT);
      return;
    }

    setIsSubmitting(true);
    try {
      await signup({
        firstName: trimmedFirstName,
        secondName: trimmedSecondName || undefined,
        lastName: trimmedLastName,
        email,
        password,
      });
      router.push("/onboarding");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "No se pudo crear la cuenta",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthCard active="signup">
      <h1 className="mt-6 text-center text-lg font-semibold tracking-tight">
        <T text="Regístrate para comenzar" />
      </h1>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <div className="flex gap-3">
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor="firstName">
              <T text="Nombre" />
            </Label>
            <Input
              id="firstName"
              required
              minLength={2}
              maxLength={50}
              value={firstName}
              aria-invalid={Boolean(nameErrors.firstName)}
              onChange={(event) => {
                setFirstName(event.target.value);
                setNameErrors((current) => ({ ...current, firstName: undefined }));
              }}
            />
            {nameErrors.firstName && (
              <p className="text-xs text-destructive">{nameErrors.firstName}</p>
            )}
          </div>
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor="secondName">
              <T text="Segundo nombre" />
            </Label>
            <Input
              id="secondName"
              maxLength={50}
              value={secondName}
              aria-invalid={Boolean(nameErrors.secondName)}
              onChange={(event) => {
                setSecondName(event.target.value);
                setNameErrors((current) => ({ ...current, secondName: undefined }));
              }}
            />
            {nameErrors.secondName && (
              <p className="text-xs text-destructive">{nameErrors.secondName}</p>
            )}
          </div>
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
            value={lastName}
            aria-invalid={Boolean(nameErrors.lastName)}
            onChange={(event) => {
              setLastName(event.target.value);
              setNameErrors((current) => ({ ...current, lastName: undefined }));
            }}
          />
          {nameErrors.lastName && (
            <p className="text-xs text-destructive">{nameErrors.lastName}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">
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
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password">
            <T text="Contraseña" />
          </Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            pattern={STRONG_PASSWORD_PATTERN}
            title={STRONG_PASSWORD_HINT}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <span className="text-xs text-muted-foreground">
            {STRONG_PASSWORD_HINT}
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="confirmPassword">
            <T text="Confirmar Contraseña" />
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
          <p className="text-sm text-destructive">{translate(error)}</p>
        )}

        <Button type="submit" disabled={isSubmitting} className="mt-2 w-full">
          {isSubmitting
            ? translate("Creando cuenta...")
            : translate("Registrar")}
        </Button>
      </form>
    </AuthCard>
  );
}
