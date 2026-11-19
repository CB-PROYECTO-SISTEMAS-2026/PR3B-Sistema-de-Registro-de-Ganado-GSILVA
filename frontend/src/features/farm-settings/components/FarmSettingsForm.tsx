"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useLanguage, useT } from "@/i18n/LanguageProvider";
import { ApiError } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getFarmSettings,
  saveFarmSettings,
  type AppLocale,
  type FarmSettings,
} from "../api";

export function FarmSettingsForm() {
  const { token } = useAuth();
  const { setLocale } = useLanguage();
  const t = useT();
  const [form, setForm] = useState<FarmSettings | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function load() {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      setForm(await getFarmSettings(token));
    } catch {
      setError("No se pudo cargar la configuración de la granja.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!token || !form || saving) return;
    setSaving(true);
    setError(null);
    setSuccess(false);
    try {
      const saved = await saveFarmSettings(token, form);
      setForm(saved);
      setLocale(saved.defaultLocale);
      setSuccess(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError(
          "La configuración cambió en otro dispositivo. Recarga los datos antes de guardar.",
        );
      } else
        setError("No se pudo guardar la configuración. Comprueba tu conexión.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-xl border bg-card p-3 sm:p-5">
      <h3 className="text-base font-semibold sm:text-lg">{t("Datos de la granja")}</h3>
      <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
        {t(
          "El idioma predeterminado se aplica a los usuarios de esta granja al ingresar.",
        )}
      </p>
      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {t(error)}
        </p>
      )}
      {loading ? (
        <p className="mt-4">{t("Cargando...")}</p>
      ) : (
        form && (
          <form onSubmit={submit} className="mt-5 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="farm-name">{t("Nombre de la granja")}</Label>
              <Input
                id="farm-name"
                maxLength={100}
                value={form.farmName}
                disabled={saving}
                onChange={(e) => {
                  setForm({ ...form, farmName: e.target.value });
                  setSuccess(false);
                }}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="farm-locale">{t("Idioma predeterminado")}</Label>
              <select
                id="farm-locale"
                value={form.defaultLocale}
                disabled={saving}
                className="h-10 w-full rounded-lg border bg-background px-3"
                onChange={(e) => {
                  setForm({
                    ...form,
                    defaultLocale: e.target.value as AppLocale,
                  });
                  setSuccess(false);
                }}
              >
                <option value="es-419">Español (Latinoamérica)</option>
                <option value="en">English</option>
              </select>
            </div>
            {success && (
              <p role="status" className="text-sm text-success-foreground">
                {t("Configuración guardada.")}
              </p>
            )}
            <Button
              disabled={saving}
              type="submit"
              className="w-full sm:w-auto"
            >
              {t(saving ? "Guardando..." : "Guardar configuración")}
            </Button>
          </form>
        )
      )}
      {!loading && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-3 w-full sm:w-auto"
          disabled={saving}
          onClick={() => void load()}
        >
          {t("Recargar datos")}
        </Button>
      )}
    </section>
  );
}
