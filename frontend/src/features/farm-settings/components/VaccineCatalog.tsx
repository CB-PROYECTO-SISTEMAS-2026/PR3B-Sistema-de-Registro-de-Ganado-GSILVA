"use client";

import { PowerSyncContext, useQuery } from "@powersync/react";
import {
  useContext,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { EllipsisVertical, Pencil, Plus, Syringe } from "lucide-react";
import { farmIdOf } from "@/features/auth/farm";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { saveVaccineOffline } from "@/features/activities/offline";
import { useT } from "@/i18n/LanguageProvider";
import { ApiError } from "@/lib/api/client";
import type { VaccineRecord } from "@/lib/powersync/schema";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  CLIENT_LIST_PAGE_SIZE,
  SearchField,
  SimplePagination,
  paginateItems,
} from "@/components/list/ClientListControls";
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

function cacheKey(farmId: string) {
  return `arreo.vaccines.cache.${farmId}`;
}

function readCache(farmId: string): CatalogVaccine[] {
  try {
    const raw = localStorage.getItem(cacheKey(farmId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CatalogVaccine[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCache(farmId: string, items: CatalogVaccine[]) {
  try {
    localStorage.setItem(cacheKey(farmId), JSON.stringify(items));
  } catch {
    /* ignore */
  }
}

function mapLocalVaccine(row: VaccineRecord): CatalogVaccine {
  return {
    id: row.id,
    name: row.name ?? "",
    lot: null,
    dose: row.dose,
    administrationRoute: row.administrationRoute,
    description: row.type,
    obligatory: false,
    status: row.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
  };
}

export function VaccineCatalog() {
  const { token, user } = useAuth();
  const t = useT();
  const db = useContext(PowerSyncContext);
  const farmId = user ? farmIdOf(user) : null;
  const localQuery = useQuery<VaccineRecord>(
    "SELECT * FROM Vaccine ORDER BY name",
  );

  const [remoteVaccines, setRemoteVaccines] = useState<CatalogVaccine[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<ReturnType<typeof emptyForm> | null>(null);
  const [editingId, setEditingId] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const localVaccines = useMemo(() => {
    if (!farmId) return [];
    return localQuery.data
      .filter((row) => !row.userId || row.userId === farmId)
      .map(mapLocalVaccine);
  }, [localQuery.data, farmId]);

  const vaccines = useMemo(() => {
    const offline = typeof navigator !== "undefined" && !navigator.onLine;
    if (db && (offline || remoteVaccines.length === 0)) {
      if (localVaccines.length > 0) return localVaccines;
      if (farmId) return readCache(farmId);
    }
    if (remoteVaccines.length > 0) return remoteVaccines;
    if (localVaccines.length > 0) return localVaccines;
    return farmId ? readCache(farmId) : [];
  }, [db, localVaccines, remoteVaccines, farmId]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return vaccines;
    return vaccines.filter((vaccine) => {
      const haystack = [
        vaccine.name,
        vaccine.lot ?? "",
        vaccine.dose ?? "",
        vaccine.administrationRoute ?? "",
        vaccine.description ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [vaccines, search]);

  const { pageItems, safePage } = paginateItems(
    filtered,
    page,
    CLIENT_LIST_PAGE_SIZE,
  );

  useEffect(() => {
    setPage(1);
  }, [search]);

  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  async function load() {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        if (farmId) setRemoteVaccines(readCache(farmId));
        return;
      }
      const items = await getCatalogVaccines(token);
      setRemoteVaccines(items);
      if (farmId) writeCache(farmId, items);
    } catch {
      if (farmId) {
        const cached = readCache(farmId);
        if (cached.length) {
          setRemoteVaccines(cached);
          return;
        }
      }
      if (localVaccines.length === 0) {
        setError("No se pudo cargar el catálogo de vacunas.");
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!form || saving || !user) return;
    setSaving(true);
    setError(null);
    setSuccess(false);
    const payload = { ...form, name: form.name.trim() };
    try {
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      let saved: CatalogVaccine;

      if (db && offline) {
        if (editingId) {
          const now = new Date().toISOString();
          await db.execute(
            `UPDATE Vaccine
             SET name = ?, dose = ?, administrationRoute = ?, status = ?, type = ?, updateDate = ?
             WHERE id = ?`,
            [
              payload.name,
              payload.dose?.trim() || null,
              payload.administrationRoute?.trim() || null,
              payload.status,
              payload.description?.trim() || null,
              now,
              editingId,
            ],
          );
          saved = {
            id: editingId,
            ...payload,
            lot: payload.lot || null,
            dose: payload.dose || null,
            administrationRoute: payload.administrationRoute || null,
            description: payload.description || null,
          };
        } else {
          const created = await saveVaccineOffline(db, farmIdOf(user), {
            name: payload.name,
            dose: payload.dose,
            administrationRoute: payload.administrationRoute,
            type: payload.description,
          });
          saved = {
            id: created.id,
            name: created.name,
            lot: payload.lot || null,
            dose: created.dose,
            administrationRoute: created.administrationRoute,
            description: payload.description || null,
            obligatory: payload.obligatory,
            status: payload.status,
          };
        }
      } else if (token) {
        saved = await saveCatalogVaccine(token, payload, editingId);
      } else {
        throw new Error(
          "Sin conexión y sin base local. Reintenta cuando vuelva la señal.",
        );
      }

      setRemoteVaccines((current) => {
        const next = [...current.filter((v) => v.id !== saved.id), saved].sort(
          (a, b) => a.name.localeCompare(b.name),
        );
        if (farmId) writeCache(farmId, next);
        return next;
      });
      setForm(null);
      setEditingId(undefined);
      setSuccess(true);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409
          ? "Ya existe una vacuna con ese nombre."
          : err instanceof Error
            ? err.message
            : "No se pudo guardar la vacuna. Comprueba tu conexión.",
      );
    } finally {
      setSaving(false);
    }
  }

  function startEdit(vaccine: CatalogVaccine) {
    const { id, ...fields } = vaccine;
    setEditingId(id);
    setForm(fields);
    setError(null);
    setSuccess(false);
  }

  const showEmpty = !loading && filtered.length === 0;

  return (
    <section className="rounded-xl border bg-card p-3 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-base font-semibold sm:text-lg">
            <Syringe className="size-4 shrink-0 sm:size-5" />
            {t("Catálogo de vacunas")}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            {t(
              "Define las vacunas obligatorias de tu granja. Desactivar una vacuna conserva su historial.",
            )}
          </p>
        </div>
        <Button
          size="sm"
          className="h-8 w-full text-xs sm:w-auto sm:text-sm"
          disabled={saving || loading}
          onClick={() => {
            setEditingId(undefined);
            setForm(emptyForm());
            setError(null);
            setSuccess(false);
          }}
        >
          <Plus className="size-4" />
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
          className="mt-4 grid gap-3 rounded-lg border p-3 sm:mt-5 sm:grid-cols-2 sm:gap-4 sm:p-4"
        >
          <h4 className="text-sm font-medium sm:col-span-2 sm:text-base">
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
          <div className="grid grid-cols-1 gap-2 sm:col-span-2 sm:flex sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              disabled={saving}
              onClick={() => setForm(null)}
            >
              {t("Cancelar")}
            </Button>
            <Button
              type="submit"
              className="w-full sm:w-auto"
              disabled={saving || !form.name.trim()}
            >
              {t(saving ? "Guardando..." : "Guardar vacuna")}
            </Button>
          </div>
        </form>
      )}

      <div className="mt-4 sm:mt-5">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder={t("Buscar vacunas...")}
          aria-label={t("Buscar por nombre, dosis o vía")}
        />
      </div>

      {loading ? (
        <p className="mt-5 text-sm">{t("Cargando...")}</p>
      ) : (
        <div className="mt-3 overflow-hidden rounded-lg border sm:mt-4">
          <div className="divide-y">
            {pageItems.map((vaccine) => (
              <div
                key={vaccine.id}
                className="flex items-start justify-between gap-3 px-3 py-3 sm:px-4 sm:py-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium sm:text-base">
                    {vaccine.name}
                  </p>
                  <p className="mt-0.5 break-words text-xs text-muted-foreground sm:text-sm">
                    {[vaccine.dose, vaccine.administrationRoute]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2 text-[11px] sm:text-xs">
                    <span className="rounded-full bg-muted px-2 py-1">
                      {t(vaccine.obligatory ? "Obligatoria" : "Opcional")}
                    </span>
                    <span className="rounded-full bg-muted px-2 py-1">
                      {t(vaccine.status === "ACTIVE" ? "Activa" : "Inactiva")}
                    </span>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    aria-label={`${t("Acciones")} · ${vaccine.name}`}
                    title={t("Acciones")}
                    disabled={saving}
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
                  >
                    <EllipsisVertical className="size-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-36">
                    <DropdownMenuItem
                      disabled={saving}
                      onClick={() => startEdit(vaccine)}
                    >
                      <Pencil />
                      {t("Editar")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ))}
            {showEmpty && (
              <p className="px-3 py-5 text-sm text-muted-foreground sm:px-4">
                {search.trim()
                  ? t("No hay vacunas que coincidan con la búsqueda.")
                  : t(
                      "No hay vacunas en el catálogo. Agrega la primera vacuna de tu granja.",
                    )}
              </p>
            )}
          </div>
          <SimplePagination
            page={safePage}
            total={filtered.length}
            onPageChange={setPage}
          />
        </div>
      )}
      {!loading && error && (
        <Button
          className="mt-3 w-full sm:w-auto"
          variant="outline"
          onClick={() => void load()}
        >
          {t("Reintentar")}
        </Button>
      )}
    </section>
  );
}
