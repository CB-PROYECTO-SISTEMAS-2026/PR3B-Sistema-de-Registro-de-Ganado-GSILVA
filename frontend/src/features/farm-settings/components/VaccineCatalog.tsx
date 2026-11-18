"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Pencil, Plus, Syringe } from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useT } from "@/i18n/LanguageProvider";
import { ApiError } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  getCatalogVaccines,
  saveCatalogVaccine,
  type CatalogVaccine,
} from "../api";

const emptyForm = (): Omit<CatalogVaccine, "id"> => ({
  name: "",
  lot: "",
  dose: "",
  administrationRoute: "",
  description: "",
  obligatory: false,
  status: "ACTIVE",
});

export function VaccineCatalog() {
  const { token } = useAuth();
  const t = useT();
  const [vaccines, setVaccines] = useState<CatalogVaccine[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<ReturnType<typeof emptyForm> | null>(null);
  const [editingId, setEditingId] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function load() {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      setVaccines(await getCatalogVaccines(token));
    } catch {
      setError("No se pudo cargar el catálogo de vacunas.");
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
      const saved = await saveCatalogVaccine(
        token,
        { ...form, name: form.name.trim() },
        editingId,
      );
      setVaccines((current) =>
        [...current.filter((v) => v.id !== saved.id), saved].sort((a, b) =>
          a.name.localeCompare(b.name),
        ),
      );
      setForm(null);
      setEditingId(undefined);
      setSuccess(true);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409
          ? "Ya existe una vacuna con ese nombre."
          : "No se pudo guardar la vacuna. Comprueba tu conexión.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-semibold">
            <Syringe className="size-5" />
            {t("Catálogo de vacunas")}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              "Define las vacunas obligatorias de tu granja. Desactivar una vacuna conserva su historial.",
            )}
          </p>
        </div>
        <Button
          disabled={saving || loading}
          onClick={() => {
            setEditingId(undefined);
            setForm(emptyForm());
            setError(null);
            setSuccess(false);
          }}
        >
          <Plus className="mr-2 size-4" />
          {t("Agregar vacuna")}
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {t(error)}
        </p>
      )}
      {success && (
        <p role="status" className="mt-4 text-sm text-success-foreground">
          {t("Vacuna guardada.")}
        </p>
      )}
      {form && (
        <form
          onSubmit={submit}
          className="mt-5 grid gap-4 rounded-lg border p-4 sm:grid-cols-2"
        >
          <h4 className="font-medium sm:col-span-2">
            {t(editingId ? "Editar vacuna" : "Agregar vacuna")}
          </h4>
          {(
            [
              ["name", "Nombre", 80],
              ["lot", "Lote", 80],
              ["dose", "Dosis", 80],
              ["administrationRoute", "Vía de administración", 100],
            ] as const
          ).map(([field, label, max]) => (
            <div key={field} className="space-y-2">
              <Label htmlFor={`vaccine-${field}`}>{t(label)}</Label>
              <Input
                id={`vaccine-${field}`}
                maxLength={max}
                required={field === "name"}
                value={form[field] ?? ""}
                disabled={saving}
                onChange={(e) => setForm({ ...form, [field]: e.target.value })}
              />
            </div>
          ))}
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="vaccine-description">{t("Descripción")}</Label>
            <Textarea
              id="vaccine-description"
              maxLength={300}
              value={form.description ?? ""}
              disabled={saving}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.obligatory}
              disabled={saving}
              onChange={(e) =>
                setForm({ ...form, obligatory: e.target.checked })
              }
            />
            {t("Vacuna obligatoria")}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.status === "ACTIVE"}
              disabled={saving}
              onChange={(e) =>
                setForm({
                  ...form,
                  status: e.target.checked ? "ACTIVE" : "INACTIVE",
                })
              }
            />
            {t("Vacuna activa")}
          </label>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setForm(null)}
            >
              {t("Cancelar")}
            </Button>
            <Button type="submit" disabled={saving || !form.name.trim()}>
              {t(saving ? "Guardando..." : "Guardar vacuna")}
            </Button>
          </div>
        </form>
      )}
      {loading ? (
        <p className="mt-5 text-sm">{t("Cargando...")}</p>
      ) : (
        <div className="mt-5 divide-y">
          {vaccines.map((vaccine) => (
            <div
              key={vaccine.id}
              className="flex flex-wrap items-center justify-between gap-3 py-4"
            >
              <div>
                <p className="font-medium">{vaccine.name}</p>
                <p className="text-sm text-muted-foreground">
                  {[vaccine.dose, vaccine.administrationRoute]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <div className="mt-2 flex gap-2 text-xs">
                  <span className="rounded-full bg-muted px-2 py-1">
                    {t(vaccine.obligatory ? "Obligatoria" : "Opcional")}
                  </span>
                  <span className="rounded-full bg-muted px-2 py-1">
                    {t(vaccine.status === "ACTIVE" ? "Activa" : "Inactiva")}
                  </span>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={saving}
                aria-label={`${t("Editar vacuna")}: ${vaccine.name}`}
                onClick={() => {
                  const { id, ...fields } = vaccine;
                  setEditingId(id);
                  setForm(fields);
                  setError(null);
                  setSuccess(false);
                }}
              >
                <Pencil className="mr-2 size-4" />
                {t("Editar")}
              </Button>
            </div>
          ))}
          {vaccines.length === 0 && (
            <p className="py-5 text-sm text-muted-foreground">
              {t(
                "No hay vacunas en el catálogo. Agrega la primera vacuna de tu granja.",
              )}
            </p>
          )}
        </div>
      )}
      {!loading && error && (
        <Button className="mt-3" variant="outline" onClick={() => void load()}>
          {t("Reintentar")}
        </Button>
      )}
    </section>
  );
}
