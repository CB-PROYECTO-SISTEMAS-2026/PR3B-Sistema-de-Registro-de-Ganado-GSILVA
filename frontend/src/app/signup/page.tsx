"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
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
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameErrors, setNameErrors] = useState<{
    firstName?: string;
    secondName?: string;
    lastName?: string;
  }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const checks = [
    password.length >= 8,
    /[A-Z]/.test(password) && /[a-z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ];
  const strengthScore = checks.filter(Boolean).length;
  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;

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
      <div className="mt-6 text-center">
        <p className={authStyles.title}>
          <T text="Crea tu cuenta" />
        </p>
        <p className="mt-1 text-xs" style={{ color: authStyles.muted }}>
          <T text="Ingresa tus datos para registrarte" />
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="firstName" className={authStyles.label}>
              <T text="Nombre" />
            </Label>
            <Input
              id="firstName"
              className={authStyles.input}
              required
              minLength={2}
              maxLength={50}
              value={firstName}
              aria-invalid={Boolean(nameErrors.firstName)}
              onChange={(event) => {
                setFirstName(event.target.value);
                setNameErrors((current) => ({
                  ...current,
                  firstName: undefined,
                }));
              }}
            />
            {nameErrors.firstName && (
              <p className="text-xs text-destructive">
                {translate(nameErrors.firstName)}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="secondName" className={authStyles.label}>
              <T text="Segundo nombre" />
            </Label>
            <Input
              id="secondName"
              className={authStyles.input}
              maxLength={50}
              value={secondName}
              aria-invalid={Boolean(nameErrors.secondName)}
              onChange={(event) => {
                setSecondName(event.target.value);
                setNameErrors((current) => ({
                  ...current,
                  secondName: undefined,
                }));
              }}
            />
            {nameErrors.secondName && (
              <p className="text-xs text-destructive">
                {translate(nameErrors.secondName)}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="lastName" className={authStyles.label}>
            <T text="Apellido" />
          </Label>
          <Input
            id="lastName"
            className={authStyles.input}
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
            <p className="text-xs text-destructive">
              {translate(nameErrors.lastName)}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email" className={authStyles.label}>
            <T text="Correo Electrónico" />
          </Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder={translate("m@example.com")}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={authStyles.input}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password" className={authStyles.label}>
              <T text="Contraseña" />
            </Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                pattern={STRONG_PASSWORD_PATTERN}
                title={translate(STRONG_PASSWORD_HINT)}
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
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-[#9CA3AF] transition-colors hover:text-[#1C2A22]"
              >
                {showPassword ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="confirmPassword" className={authStyles.label}>
                <T text="Confirmar" />
              </Label>
              {passwordsMatch && (
                <CheckCircle2 className="size-3.5 text-[#22C55E]" />
              )}
            </div>
            <div className="relative">
              <Input
                id="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className={`${authStyles.input} pr-10`}
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={
                  showConfirmPassword
                    ? translate("Hide password")
                    : translate("Show password")
                }
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-[#9CA3AF] transition-colors hover:text-[#1C2A22]"
              >
                {showConfirmPassword ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        {password.length > 0 && (
          <div
            aria-hidden="true"
            className="grid grid-cols-4 gap-1.5"
          >
            {[0, 1, 2, 3].map((idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx < strengthScore
                    ? strengthScore === 4
                      ? "bg-[#22C55E]"
                      : "bg-amber-500"
                    : "bg-[#E5E2DB]"
                }`}
              />
            ))}
          </div>
        )}
        <span className="text-[11px] leading-relaxed" style={{ color: authStyles.muted }}>
          {translate(STRONG_PASSWORD_HINT)}
        </span>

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
              {translate("Creando cuenta...")}
            </span>
          ) : (
            translate("Crear cuenta")
          )}
        </Button>

        <p className="text-center text-sm" style={{ color: authStyles.muted }}>
          <T text="¿Ya tienes cuenta?" />{" "}
          <Link href="/login" className={authStyles.link}>
            <T text="Iniciar sesión" />
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}
