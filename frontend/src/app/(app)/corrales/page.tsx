"use client";
import { hasPermission } from "@/features/auth/permissions";
import { T, useT } from "@/i18n/LanguageProvider";

import { Loader2, Move, Plus, Trash2, Warehouse } from "lucide-react";
import { PowerSyncContext } from "@powersync/react";
import { useContext, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CLIENT_LIST_PAGE_SIZE,
  SearchField,
  SimplePagination,
  paginateItems,
} from "@/components/list/ClientListControls";
import { farmIdOf } from "@/features/auth/farm";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { usePlanLimits } from "@/features/billing/hooks/usePlanLimits";
import { ApiError } from "@/lib/api/client";
import {
  createCorralRequest,
  updateCorralRequest,
} from "@/features/corrals/api";
import { useCorrals } from "@/features/corrals/hooks/useCorrals";
import type { Corral } from "@/features/corrals/types";
import {
  MAX_CORRAL_CAPACITY,
  MAX_CORRAL_SIZE,
  parseCorralCapacity,
  parseCorralSize,
} from "@/features/corrals/capacity";
import { CorralListItem } from "@/features/corrals/components/CorralListItem";
import { MoveAnimalsWizard } from "@/features/corrals/components/MoveAnimalsWizard";
import {
  deactivateCorral,
  insertCorral,
  updateCorral,
} from "@/features/herd/db";
import { CORRAL_NAME_REGEX } from "@/lib/validation/formats";

export default function CorralesPage() {
  const translate = useT();
  const db = useContext(PowerSyncContext);
  const { token, user } = useAuth();
  const canWrite = hasPermission(user, "corrales:write");
  const { check: checkLimit } = usePlanLimits();
  const { list, isLoading, error } = useCorrals();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingCorral, setEditingCorral] = useState<Corral | null>(null);
  const [isMoveOpen, setIsMoveOpen] = useState(false);
  const [moveNotice, setMoveNotice] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [size, setSize] = useState("");
  const [capacity, setCapacity] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [sizeError, setSizeError] = useState<string | null>(null);
  const [capacityError, setCapacityError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pendingDeactivate, setPendingDeactivate] = useState<Corral | null>(
    null,
  );
  const [isDeactivating, setIsDeactivating] = useState(false);

  const filteredCorrals = useMemo(() => {
    const items = list?.items ?? [];
    const query = search.trim().toLowerCase();
    if (!query) return items;
    return items.filter((corral) => {
      const haystack = [
        corral.name,
        String(corral.capacity),
        String(corral.animalesActuales),
        String(corral.size),
        corral.status,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [list?.items, search]);

  const { pageItems, safePage } = paginateItems(
    filteredCorrals,
    page,
    CLIENT_LIST_PAGE_SIZE,
  );

  useEffect(() => {
    setPage(1);
  }, [search]);

  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    setNameError(null);
    setSizeError(null);
    setCapacityError(null);

    if (!user) return;

    const trimmedName = name.trim();
    if (!trimmedName) {
      setNameError("El nombre del corral es obligatorio.");
      return;
    }
    if (!CORRAL_NAME_REGEX.test(trimmedName)) {
      setNameError(
        "El nombre del corral solo puede contener letras, números, espacios y guiones.",
      );
      return;
    }

    const parsedSize = parseCorralSize(size);
    if (parsedSize === null) {
      setSizeError(
        "El tamaño debe estar entre 0 y 100 hectáreas, con máximo 2 decimales.",
      );
      return;
    }

    const parsedCapacity = parseCorralCapacity(capacity);
    if (parsedCapacity === null) {
      setCapacityError("La capacidad debe ser un entero entre 1 y 1000.");
      return;
    }
    if (editingCorral && parsedCapacity < editingCorral.animalesActuales) {
      setCapacityError(
        `La capacidad no puede ser menor a los ${editingCorral.animalesActuales} animales que ya están en el corral.`,
      );
      return;
    }

    setIsSubmitting(true);
    try {
      if (!editingCorral) {
        const planLimit = await checkLimit("corrals");
        if (!planLimit.allowed) {
          setFormError(planLimit.message);
          return;
        }
      }
      if (db) {
        const now = new Date().toISOString();
        if (editingCorral) {
          await updateCorral(db, editingCorral.id, {
            name: trimmedName,
            size: parsedSize,
            capacity: parsedCapacity,
          });
        } else {
          await insertCorral(db, {
            id: crypto.randomUUID(),
            name: trimmedName,
            size: parsedSize,
            capacity: parsedCapacity,
            status: "ACTIVE",
            registerDate: now,
            lastUpdate: now,
            userId: farmIdOf(user),
          });
        }
      } else if (token) {
        if (editingCorral) {
          await updateCorralRequest(token, editingCorral.id, {
            name: trimmedName,
            size: parsedSize,
            capacity: parsedCapacity,
          });
        } else {
          await createCorralRequest(token, {
            name: trimmedName,
            size: parsedSize,
            capacity: parsedCapacity,
          });
        }
      } else {
        setFormError(
          "Sin conexión y sin base local. Reintenta cuando vuelva la señal.",
        );
        return;
      }
      setName("");
      setSize("");
      setCapacity("");
      setIsCreateOpen(false);
      setEditingCorral(null);
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "No se pudo crear el corral",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const totalCapacity = list?.items.reduce(
    (sum, corral) => sum + corral.capacity,
    0,
  );
  const occupiedAnimals = list?.items.reduce(
    (sum, corral) => sum + corral.animalesActuales,
    0,
  );

  function openEdit(corral: Corral) {
    setEditingCorral(corral);
    setName(corral.name);
    setSize(String(corral.size));
    setCapacity(String(corral.capacity));
    setFormError(null);
    setNameError(null);
    setSizeError(null);
    setCapacityError(null);
    setIsCreateOpen(true);
  }

  async function confirmDeactivate() {
    if (!pendingDeactivate) return;
    setIsDeactivating(true);
    setFormError(null);
    try {
      if (db) {
        await deactivateCorral(db, pendingDeactivate.id);
      } else if (token) {
        await updateCorralRequest(token, pendingDeactivate.id, {
          status: "INACTIVE",
        });
      }
      setPendingDeactivate(null);
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : "No se pudo desactivar el corral",
      );
    } finally {
      setIsDeactivating(false);
    }
  }

  function closeForm() {
    setIsCreateOpen(false);
    setEditingCorral(null);
    setName("");
    setSize("");
    setCapacity("");
    setFormError(null);
    setNameError(null);
    setSizeError(null);
    setCapacityError(null);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-4">
        <div className="min-w-0">
          <h1 className="text-lg font-semibold tracking-tight sm:text-xl md:text-2xl">
            <T text="Gestión de Corrales" />
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            <T text="Administra la capacidad de cada corral y su ocupación actual." />
          </p>
        </div>
        {canWrite && (
          <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 md:flex md:w-auto md:flex-wrap">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 w-full text-xs sm:text-sm md:w-auto"
              onClick={() => {
                setMoveNotice(null);
                setIsMoveOpen(true);
              }}
            >
              <Move className="h-4 w-4" />
              <T text="Mover animales" />
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-8 w-full text-xs sm:text-sm md:w-auto"
              onClick={() => {
                setEditingCorral(null);
                setName("");
                setSize("");
                setCapacity("");
                setFormError(null);
                setIsCreateOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              <T text="Agregar corral" />
            </Button>
          </div>
        )}
      </div>

      {moveNotice && (
        <p
          role="status"
          className="mt-4 rounded-md border border-primary/30 bg-primary/5 p-3 text-sm text-primary"
        >
          {translate(moveNotice)}
        </p>
      )}
      <MoveAnimalsWizard
        open={isMoveOpen}
        corrals={list?.items ?? []}
        onOpenChange={setIsMoveOpen}
        onMoved={(count, destinationName) => {
          setMoveNotice(
            `${count} ${count === 1 ? "animal trasladado" : "animales trasladados"} a ${destinationName}.`,
          );
        }}
      />

      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <T text="Corrales registrados" />
              </p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-semibold">
                  {list?.total ?? "—"}
                </span>
              </div>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <Warehouse className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <T text="Capacidad total" />
              </p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-semibold">
                  {totalCapacity ?? "—"}
                </span>
                <span className="text-xs font-medium text-primary">
                  <T text="cabezas" />
                </span>
              </div>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <Warehouse className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <T text="Animales alojados" />
              </p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-semibold">
                  {occupiedAnimals ?? "—"}
                </span>
              </div>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <Warehouse className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6 gap-0 py-0">
        <CardHeader className="space-y-3 border-b py-3 sm:py-4">
          <CardTitle className="text-base sm:text-lg">
            <T text="Listado de Corrales" />
            <span className="ml-1.5 font-normal text-muted-foreground">
              ({filteredCorrals.length})
            </span>
          </CardTitle>
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder={translate("Buscar corrales...")}
            aria-label={translate("Buscar por nombre, capacidad u ocupación")}
          />
        </CardHeader>

        {(error || (formError && !isCreateOpen)) && (
          <p className="px-3 pt-3 text-sm text-destructive sm:px-4">
            {translate(formError && !isCreateOpen ? formError : error)}
          </p>
        )}

        <div className="flex flex-col gap-3 p-3 sm:p-4">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">
              <T text="Cargando corrales..." />
            </p>
          ) : pageItems.length ? (
            pageItems.map((corral) => (
              <CorralListItem
                key={corral.id}
                corral={corral}
                onEdit={canWrite ? openEdit : undefined}
                onDeactivate={canWrite ? setPendingDeactivate : undefined}
              />
            ))
          ) : (
            <p className="text-sm text-muted-foreground">
              {search.trim()
                ? translate("No hay corrales que coincidan con la búsqueda.")
                : translate("No hay corrales registrados todavía.")}
            </p>
          )}
        </div>
        <SimplePagination
          page={safePage}
          total={filteredCorrals.length}
          onPageChange={setPage}
        />
      </Card>

      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6">
          <div className="w-full max-w-lg rounded-2xl bg-background p-6 shadow-2xl ring-1 ring-border">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">
                  {editingCorral
                    ? translate("Editar corral")
                    : translate("Agregar corral")}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {editingCorral
                    ? translate(
                        "Actualiza el nombre, el tamaño y la capacidad del corral.",
                      )
                    : translate(
                        "Crea un nuevo corral para organizar tu ganado.",
                      )}
                </p>
              </div>
              <button
                type="button"
                className="text-muted-foreground transition hover:text-foreground"
                onClick={closeForm}
                aria-label={translate("Cerrar")}
              >
                ×
              </button>
            </div>

            <form
              onSubmit={handleCreate}
              className="mt-6 flex flex-col gap-4"
              noValidate
            >
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="name">
                  <T text="Nombre" />
                </Label>
                <Input
                  id="name"
                  required
                  value={name}
                  aria-invalid={Boolean(nameError)}
                  onChange={(event) => {
                    setName(
                      event.target.value.replace(/[^\p{L}\p{N}\s-]/gu, ""),
                    );
                    setNameError(null);
                  }}
                  placeholder={translate("Corral 1")}
                />
                {nameError && (
                  <p className="text-xs text-destructive">{nameError}</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="size">
                    <T text="Tamaño (hectáreas)" />
                  </Label>
                  <Input
                    id="size"
                    type="number"
                    min="0"
                    max={MAX_CORRAL_SIZE}
                    step="0.01"
                    required
                    value={size}
                    aria-invalid={Boolean(sizeError)}
                    onChange={(event) => {
                      setSize(event.target.value);
                      setSizeError(null);
                    }}
                    placeholder={translate("12.5")}
                  />
                  {sizeError && (
                    <p className="text-xs text-destructive">{sizeError}</p>
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="capacity">
                    <T text="Capacidad (animales)" />
                  </Label>
                  <Input
                    id="capacity"
                    type="number"
                    min={Math.max(1, editingCorral?.animalesActuales ?? 1)}
                    max={MAX_CORRAL_CAPACITY}
                    step="1"
                    required
                    value={capacity}
                    aria-invalid={Boolean(capacityError)}
                    onChange={(event) => {
                      setCapacity(event.target.value);
                      setCapacityError(null);
                    }}
                    placeholder={translate("120")}
                  />
                  {capacityError && (
                    <p className="text-xs text-destructive">{capacityError}</p>
                  )}
                  {editingCorral && editingCorral.animalesActuales > 0 && (
                    <span className="text-xs text-muted-foreground">
                      <T text="Hay" /> {editingCorral.animalesActuales}{" "}
                      <T text="animales en este corral; la capacidad no puede ser menor." />
                    </span>
                  )}
                </div>
              </div>

              {formError && (
                <p className="text-sm text-destructive">
                  {translate(formError)}
                </p>
              )}

              <div className="mt-2 flex justify-end gap-3">
                <Button type="button" variant="outline" onClick={closeForm}>
                  <T text="Cancelar" />
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting
                    ? translate("Guardando...")
                    : editingCorral
                      ? translate("Guardar cambios")
                      : translate("Crear corral")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <AlertDialog
        open={pendingDeactivate !== null}
        onOpenChange={(open) => {
          if (!open && !isDeactivating) setPendingDeactivate(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive dark:bg-destructive/20 dark:text-destructive">
              <Trash2 />
            </AlertDialogMedia>
            <AlertDialogTitle>
              <T text="¿Eliminar corral?" />
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDeactivate ? (
                <>
                  <T text="El corral" />{" "}
                  <strong>“{pendingDeactivate.name}”</strong>{" "}
                  <T text="se desactivará y dejará de aparecer en el listado." />
                </>
              ) : (
                <T text="El corral se desactivará y dejará de aparecer en el listado." />
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel variant="outline" disabled={isDeactivating}>
              <T text="Cancelar" />
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeactivating}
              onClick={(event) => {
                event.preventDefault();
                void confirmDeactivate();
              }}
            >
              {isDeactivating ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  {translate("Eliminando...")}
                </>
              ) : (
                translate("Eliminar")
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
