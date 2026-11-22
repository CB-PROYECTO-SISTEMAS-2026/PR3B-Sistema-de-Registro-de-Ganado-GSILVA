"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
    <div className="flex flex-1 items-center justify-center bg-background px-6 py-16 text-foreground">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-semibold tracking-tight">
          <T text="Recuperar contraseña" />
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          <T text="Te enviaremos un enlace para crear una nueva contraseña." />
        </p>

        {sent ? (
          <Card className="mt-8">
            <CardContent className="text-sm text-success-foreground">
              <T text="Si el correo existe en el sistema, revisa tu bandeja de entrada para continuar." />
            </CardContent>
          </Card>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">
                <T text="Correo" />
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

            {error && (
              <p className="text-sm text-destructive">{translate(error)}</p>
            )}

            <Button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 w-full"
            >
              {isSubmitting ? translate("Enviando...") : translate("Enviar enlace")}
            </Button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-muted-foreground">
          <Link
            href="/login"
            className="font-medium text-primary hover:underline"
          >
            <T text="Volver a iniciar sesión" />
          </Link>
        </p>
      </div>
    </div>
  );
}
