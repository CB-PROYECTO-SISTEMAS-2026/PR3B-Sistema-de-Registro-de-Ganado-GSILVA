"use client";

import { Move, Plus, Warehouse } from "lucide-react";
import { PowerSyncContext } from "@powersync/react";
import { useContext, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { farmIdOf } from "@/features/auth/farm";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { usePlanLimits } from "@/features/billing/hooks/usePlanLimits";
import { ApiError } from "@/lib/api/client";
import { createCorralRequest, updateCorralRequest } from "@/features/corrals/api";
import { useCorrals } from "@/features/corrals/hooks/useCorrals";
import type { Corral } from "@/features/corrals/types";
import { CorralListItem } from "@/features/corrals/components/CorralListItem";
import { MoveAnimalsWizard } from "@/features/corrals/components/MoveAnimalsWizard";
import { deactivateCorral, insertCorral, updateCorral } from "@/features/herd/db";

export default function CorralesPage() {
    const db = useContext(PowerSyncContext);
    const { token, user } = useAuth();
    const { check: checkLimit } = usePlanLimits();
    const { list, isLoading, error, refresh } = useCorrals();
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [editingCorral, setEditingCorral] = useState<Corral | null>(null);
    const [isMoveOpen, setIsMoveOpen] = useState(false);
    const [moveNotice, setMoveNotice] = useState<string | null>(null);
    const [name, setName] = useState("");
    const [size, setSize] = useState("");
    const [capacity, setCapacity] = useState("");
    const [formError, setFormError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    async function handleCreate(event: FormEvent) {
        event.preventDefault();
        setFormError(null);

        if (!user) return;

        if (editingCorral && Number(capacity) < editingCorral.animalesActuales) {
            setFormError(
                `La capacidad no puede ser menor a los ${editingCorral.animalesActuales} animales que ya están en el corral. Mueve animales a otro corral antes de reducirla.`,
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
                        name,
                        size: Number(size),
                        capacity: Number(capacity),
                    });
                } else {
                    await insertCorral(db, {
                        id: crypto.randomUUID(),
                        name,
                        size: Number(size),
                        capacity: Number(capacity),
                        status: "ACTIVE",
                        registerDate: now,
                        lastUpdate: now,
                        userId: farmIdOf(user),
                    });
                }
            } else if (token) {
                if (editingCorral) {
                    await updateCorralRequest(token, editingCorral.id, {
                        name,
                        size: Number(size),
                        capacity: Number(capacity),
                    });
                } else {
                    await createCorralRequest(token, {
                        name,
                        size: Number(size),
                        capacity: Number(capacity),
                    });
                }
            } else {
                setFormError("Sin conexión y sin base local. Reintenta cuando vuelva la señal.");
                return;
            }
            setName("");
            setSize("");
            setCapacity("");
            setIsCreateOpen(false);
            setEditingCorral(null);
            refresh();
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
        setIsCreateOpen(true);
    }

    async function handleDeactivate(corral: Corral) {
        if (!window.confirm(`¿Desactivar el corral “${corral.name}”?`)) return;
        try {
            if (db) {
                await deactivateCorral(db, corral.id);
            } else if (token) {
                await updateCorralRequest(token, corral.id, { status: "INACTIVE" });
            }
            refresh();
        } catch (err) {
            setFormError(
                err instanceof ApiError ? err.message : "No se pudo desactivar el corral",
            );
        }
    }

    function closeForm() {
        setIsCreateOpen(false);
        setEditingCorral(null);
        setName("");
        setSize("");
        setCapacity("");
        setFormError(null);
    }

    return (
        <div className="mx-auto max-w-7xl px-6 py-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Gestión de Corrales
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Administra la capacidad de cada corral y su ocupación actual.
                    </p>
                </div>
                <div className="flex flex-wrap gap-3">
                    <Button type="button" variant="outline" onClick={() => { setMoveNotice(null); setIsMoveOpen(true); }}>
                        <Move className="h-4 w-4" />
                        Mover animales
                    </Button>
                    <Button type="button" onClick={() => {
                        setEditingCorral(null);
                        setName("");
                        setSize("");
                        setCapacity("");
                        setFormError(null);
                        setIsCreateOpen(true);
                    }}>
                        <Plus className="h-4 w-4" />
                        Agregar corral
                    </Button>
                </div>
            </div>

            {moveNotice && <p role="status" className="mt-4 rounded-md border border-primary/30 bg-primary/5 p-3 text-sm text-primary">{moveNotice}</p>}
            <MoveAnimalsWizard
                open={isMoveOpen}
                corrals={list?.items ?? []}
                onOpenChange={setIsMoveOpen}
                onMoved={(count, destinationName) => {
                    setMoveNotice(
                        `${count} ${count === 1 ? "animal trasladado" : "animales trasladados"} a ${destinationName}.`,
                    );
                    refresh();
                }}
            />

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Card>
                    <CardContent className="flex items-center justify-between">
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                Corrales registrados
                            </p>
                            <div className="mt-2 flex items-baseline gap-2">
                                <span className="text-2xl font-semibold">{list?.total ?? "—"}</span>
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
                                Capacidad total
                            </p>
                            <div className="mt-2 flex items-baseline gap-2">
                                <span className="text-2xl font-semibold">
                                    {totalCapacity ?? "—"}
                                </span>
                                <span className="text-xs font-medium text-primary">cabezas</span>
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
                                Animales alojados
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
                <CardHeader className="border-b py-4">
                    <CardTitle>Listado de Corrales</CardTitle>
                </CardHeader>

                {error && <p className="px-4 pt-3 text-sm text-destructive">{error}</p>}

                <div className="flex flex-col gap-3 p-4">
                    {isLoading ? (
                        <p className="text-sm text-muted-foreground">Cargando corrales...</p>
                    ) : list?.items.length ? (
                        list.items.map((corral) => (
                            <CorralListItem
                                key={corral.id}
                                corral={corral}
                                onEdit={openEdit}
                                onDeactivate={handleDeactivate}
                            />
                        ))
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            No hay corrales registrados todavía.
                        </p>
                    )}
                </div>
            </Card>

            {isCreateOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6">
                    <div className="w-full max-w-lg rounded-2xl bg-background p-6 shadow-2xl ring-1 ring-border">
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <h2 className="text-xl font-semibold tracking-tight">
                                    {editingCorral ? "Editar corral" : "Agregar corral"}
                                </h2>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    {editingCorral
                                        ? "Actualiza el nombre, el tamaño y la capacidad del corral."
                                        : "Crea un nuevo corral para organizar tu ganado."}
                                </p>
                            </div>
                            <button
                                type="button"
                                className="text-muted-foreground transition hover:text-foreground"
                                onClick={closeForm}
                                aria-label="Cerrar"
                            >
                                ×
                            </button>
                        </div>

                        <form onSubmit={handleCreate} className="mt-6 flex flex-col gap-4">
                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor="name">Nombre</Label>
                                <Input
                                    id="name"
                                    required
                                    value={name}
                                    onChange={(event) => setName(event.target.value)}
                                    placeholder="Corral 1"
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="flex flex-col gap-1.5">
                                    <Label htmlFor="size">Tamaño (hectáreas)</Label>
                                    <Input
                                        id="size"
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        required
                                        value={size}
                                        onChange={(event) => setSize(event.target.value)}
                                        placeholder="12.5"
                                    />
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <Label htmlFor="capacity">Capacidad (animales)</Label>
                                    {editingCorral && (
                                        <p className="text-xs text-muted-foreground">
                                            Actualmente hay {editingCorral.animalesActuales} animales
                                            asignados. La capacidad no puede ser menor.
                                        </p>
                                    )}
                                    <Input
                                        id="capacity"
                                        type="number"
                                        min={Math.max(1, editingCorral?.animalesActuales ?? 1)}
                                        step="1"
                                        required
                                        value={capacity}
                                        onChange={(event) => setCapacity(event.target.value)}
                                        placeholder="120"
                                    />
                                    {editingCorral && editingCorral.animalesActuales > 0 && (
                                        <span className="text-xs text-muted-foreground">
                                            Hay {editingCorral.animalesActuales} animales en este corral; la capacidad no puede ser menor.
                                        </span>
                                    )}
                                </div>
                            </div>

                            {formError && <p className="text-sm text-destructive">{formError}</p>}

                            <div className="mt-2 flex justify-end gap-3">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={closeForm}
                                >
                                    Cancelar
                                </Button>
                                <Button type="submit" disabled={isSubmitting}>
                                    {isSubmitting
                                        ? "Guardando..."
                                        : editingCorral
                                          ? "Guardar cambios"
                                          : "Crear corral"}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

        </div>
    );
}
