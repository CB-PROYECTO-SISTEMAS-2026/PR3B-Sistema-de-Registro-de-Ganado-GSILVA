"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
} from "lucide-react";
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

  const inputClass =
    "h-10 rounded-xl border-[#dce0d4] bg-[#fafbf7] text-sm transition-all focus-visible:border-[#587848] focus-visible:bg-white focus-visible:ring-[#587848]/25 dark:border-[#24382b] dark:bg-[#0f1a13] dark:focus-visible:border-[#9ec468] dark:focus-visible:bg-[#15231a]";

  return (
    <AuthCard active="signup">
      <div className="animate-in fade-in slide-in-from-bottom-2 mt-6 text-center duration-300">
        <h1 className="text-xl font-semibold tracking-tight text-[#20382b] dark:text-[#ecf2e6]">
          <T text="Regístrate para comenzar" />
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3.5">
        <div className="animate-in fade-in slide-in-from-bottom-2 grid grid-cols-1 gap-3 duration-300 [animation-delay:60ms] fill-mode-both sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor="firstName"
              className="text-xs font-semibold text-[#20382b] dark:text-[#ecf2e6]"
            >
              <T text="Nombre" />
            </Label>
            <Input
              id="firstName"
              className={inputClass}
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
          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor="secondName"
              className="text-xs font-semibold text-[#20382b] dark:text-[#ecf2e6]"
            >
              <T text="Segundo nombre" />
            </Label>
            <Input
              id="secondName"
              className={inputClass}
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

        <div className="animate-in fade-in slide-in-from-bottom-2 flex flex-col gap-1.5 duration-300 [animation-delay:110ms] fill-mode-both">
          <Label
            htmlFor="lastName"
            className="text-xs font-semibold text-[#20382b] dark:text-[#ecf2e6]"
          >
            <T text="Apellido" />
          </Label>
          <Input
            id="lastName"
              className={inputClass}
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

        <div className="animate-in fade-in slide-in-from-bottom-2 flex flex-col gap-1.5 duration-300 [animation-delay:160ms] fill-mode-both">
          <Label
            htmlFor="email"
            className="text-xs font-semibold text-[#20382b] dark:text-[#ecf2e6]"
          >
            <T text="Correo Electrónico" />
          </Label>
          <div className="group relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#87967b] transition-colors group-focus-within:text-[#587848] dark:text-[#788b71] dark:group-focus-within:text-[#d9ed94]" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder={translate("example@gmail.com")}
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={`${inputClass} pl-9`}
            />
          </div>
        </div>

        <div className="animate-in fade-in slide-in-from-bottom-2 flex flex-col gap-1.5 duration-300 [animation-delay:210ms] fill-mode-both">
          <Label
            htmlFor="password"
            className="text-xs font-semibold text-[#20382b] dark:text-[#ecf2e6]"
          >
            <T text="Contraseña" />
          </Label>
          <div className="group relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#87967b] transition-colors group-focus-within:text-[#587848] dark:text-[#788b71] dark:group-focus-within:text-[#d9ed94]" />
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
              className={`${inputClass} pr-9 pl-9`}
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
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-[#87967b] transition-colors hover:text-[#20382b] dark:text-[#788b71] dark:hover:text-white"
            >
              {showPassword ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </button>
          </div>

          {/* Animated Password Strength Meter */}
          {password.length > 0 && (
            <div
              aria-hidden="true"
              className="animate-in fade-in mt-1 grid grid-cols-4 gap-1.5 duration-200"
            >
              {[0, 1, 2, 3].map((idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    idx < strengthScore
                      ? strengthScore === 4
                        ? "bg-[#587848] dark:bg-[#9ec468]"
                        : "bg-amber-500"
                      : "bg-[#dce0d4] dark:bg-[#24382b]"
                  }`}
                />
              ))}
            </div>
          )}

          <span className="text-[11px] leading-relaxed text-[#657063] dark:text-[#98a892]">
            {translate(STRONG_PASSWORD_HINT)}
          </span>
        </div>

        <div className="animate-in fade-in slide-in-from-bottom-2 flex flex-col gap-1.5 duration-300 [animation-delay:260ms] fill-mode-both">
          <div className="flex items-center justify-between">
            <Label
              htmlFor="confirmPassword"
              className="text-xs font-semibold text-[#20382b] dark:text-[#ecf2e6]"
            >
              <T text="Confirmar Contraseña" />
            </Label>
            {passwordsMatch && (
              <span className="animate-in fade-in zoom-in-95 inline-flex items-center gap-1 text-[11px] font-medium text-[#587848] dark:text-[#9ec468]">
                <CheckCircle2 className="size-3.5" />
              </span>
            )}
          </div>
          <div className="group relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#87967b] transition-colors group-focus-within:text-[#587848] dark:text-[#788b71] dark:group-focus-within:text-[#d9ed94]" />
            <Input
              id="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              minLength={8}
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className={`${inputClass} pr-9 pl-9`}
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
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-[#87967b] transition-colors hover:text-[#20382b] dark:text-[#788b71] dark:hover:text-white"
            >
              {showConfirmPassword ? (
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

        <div className="animate-in fade-in slide-in-from-bottom-2 pt-1 duration-300 [animation-delay:310ms] fill-mode-both">
          <Button
            type="submit"
            disabled={isSubmitting}
            className="group h-11 w-full rounded-xl bg-[#20382b] text-sm font-semibold text-white shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#2c4c3b] hover:shadow-lg dark:bg-[#d9ed94] dark:text-[#142419] dark:hover:bg-[#e5f7ad]"
          >
            {isSubmitting ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="size-4 animate-spin" />
                {translate("Creando cuenta...")}
              </span>
            ) : (
              <span className="inline-flex items-center gap-2">
                {translate("Registrar")}
                <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
              </span>
            )}
          </Button>
        </div>
      </form>
    </AuthCard>
  );
}
