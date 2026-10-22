"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { ArrowRightLeft, Pencil, Plus, UserPlus, Warehouse } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { DataTable } from "@/components/data-table/DataTable";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { CATEGORY_LABEL } from "@/features/herd/labels";
import type { AnimalCategory, AnimalGender } from "@/features/herd/types";
import { ApiError } from "@/lib/api/client";
import {
    createCorralRequest,
    moveAnimalsMassRequest,
    updateCorralRequest,
} from "@/features/corrals/api";
import { useCorrals } from "@/features/corrals/hooks/useCorrals";
import type { Corral } from "@/features/corrals/types";
import { AssignAnimalsDialog } from "@/features/corrals/components/AssignAnimalsDialog";

const ALL = "all";
const GENDER_LABEL: Record<AnimalGender, string> = {
    MALE: "Macho",
    FEMALE: "Hembra",
};
const GENDER_OPTIONS = ["MALE", "FEMALE"] as const;
const CATEGORY_OPTIONS = Object.keys(CATEGORY_LABEL) as AnimalCategory[];

type MoveStep = 1 | 2 | 3;

export default function CorralesPage() {
    const { token } = useAuth();
    const { list, isLoading, error, refresh } = useCorrals();
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [editingCorral, setEditingCorral] = useState<Corral | null>(null);
    const [isMoveOpen, setIsMoveOpen] = useState(false);
    const [isAssignOpen, setIsAssignOpen] = useState(false);
    const [assignNotice, setAssignNotice] = useState<string | null>(null);
    const [nombre, setNombre] = useState("");
    const [hectareas, setHectareas] = useState("");
    const [capacidadMaxima, setCapacidadMaxima] = useState("");
    const [formError, setFormError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [moveStep, setMoveStep] = useState<MoveStep>(1);
    const [moveError, setMoveError] = useState<string | null>(null);
    const [moveLoading, setMoveLoading] = useState(false);
    const [moveSubmitting, setMoveSubmitting] = useState(false);
    const [moveResult, setMoveResult] = useState<{
        matched: number;
        moved: number;
        corralOrigen: Corral | null;
        corralDestino: Corral | null;
    } | null>(null);
    const [moveFilters, setMoveFilters] = useState({
        corralOrigen: "",
        sexo: "" as AnimalGender | "",
        categoria: "" as AnimalCategory | "",
        corralDestino: "",
        edadMinima: "",
        edadMaxima: "",
    });

    const columns = useMemo<ColumnDef<Corral>[]>(
        () => [
            {
                header: "Nombre",
                accessorKey: "nombre",
                cell: ({ getValue }) => (
                    <span className="font-medium">{getValue<string>()}</span>
                ),
            },
            {
                header: "Capacidad Máxima",
                accessorKey: "capacidadMaxima",
                cell: ({ row, getValue }) => (
                    <div className="flex flex-col">
                        <span>{getValue<number>()} cabezas</span>
                        <span className="text-xs text-muted-foreground">
                            {row.original.animalesActuales} ocupadas · {row.original.capacidadDisponible} libres
                        </span>
                    </div>
                ),
            },
            {
                header: "Ocupación",
                accessorKey: "ocupacionPorcentaje",
                cell: ({ getValue }) => {
                    const value = getValue<number>();
                    return <span className="font-medium text-primary">{value}%</span>;
                },
            },
            {
                header: "Acciones",
                id: "actions",
                cell: ({ row }) => (
                    <Button type="button" variant="outline" size="sm" onClick={() => openEdit(row.original)}>
                        <Pencil className="h-4 w-4" />
                        Editar
                    </Button>
                ),
            },
        ],
        [],
    );

    function openEdit(corral: Corral) {
        setEditingCorral(corral);
        setNombre(corral.nombre);
        setHectareas(corral.hectareas?.toString() ?? "");
        setCapacidadMaxima(corral.capacidadMaxima.toString());
        setFormError(null);
        setIsCreateOpen(true);
    }

    async function handleCreate(event: FormEvent) {
        event.preventDefault();
        setFormError(null);

        if (!token) return;

        setIsSubmitting(true);
        try {
            const payload = {
                nombre,
                hectareas: hectareas ? Number(hectareas) : undefined,
                capacidadMaxima: Number(capacidadMaxima),
            };
            if (editingCorral) {
                await updateCorralRequest(token, editingCorral.id, payload);
            } else {
                await createCorralRequest(token, payload);
            }
            setNombre("");
            setHectareas("");
            setCapacidadMaxima("");
            setEditingCorral(null);
            setIsCreateOpen(false);
            refresh();
        } catch (err) {
            setFormError(
                err instanceof ApiError ? err.message : "No se pudo guardar el corral",
            );
        } finally {
            setIsSubmitting(false);
        }
    }

    function openMoveModal() {
        setIsMoveOpen(true);
        setMoveStep(1);
        setMoveError(null);
        setMoveResult(null);
    }

    function resetMoveModal() {
        setIsMoveOpen(false);
        setMoveStep(1);
        setMoveError(null);
        setMoveLoading(false);
        setMoveSubmitting(false);
        setMoveResult(null);
        setMoveFilters({
            corralOrigen: "",
            sexo: "",
            categoria: "",
            corralDestino: "",
            edadMinima: "",
            edadMaxima: "",
        });
    }

    function buildMovePayload(preview: boolean) {
        return {
            corralOrigen: moveFilters.corralOrigen,
            corralDestino: moveFilters.corralDestino,
            sexo: moveFilters.sexo || undefined,
            categoria: moveFilters.categoria || undefined,
            edadMinima: moveFilters.edadMinima ? Number(moveFilters.edadMinima) : undefined,
            edadMaxima: moveFilters.edadMaxima ? Number(moveFilters.edadMaxima) : undefined,
            preview,
        };
    }

    async function handlePreviewMove() {
        if (!token) return;

        if (!moveFilters.corralOrigen || !moveFilters.corralDestino) {
            setMoveError("Selecciona corral de origen y destino.");
            return;
        }

        if (moveFilters.corralOrigen === moveFilters.corralDestino) {
            setMoveError("El corral de origen y destino debe ser distinto.");
            return;
        }

        if (
            moveFilters.edadMinima &&
            moveFilters.edadMaxima &&
            Number(moveFilters.edadMinima) > Number(moveFilters.edadMaxima)
        ) {
            setMoveError("La edad mínima no puede ser mayor que la edad máxima.");
            return;
        }

        setMoveError(null);
        setMoveLoading(true);
        try {
            const result = await moveAnimalsMassRequest(token, buildMovePayload(true));
            setMoveResult({
                matched: result.matched,
                moved: result.moved,
                corralOrigen: result.corralOrigen,
                corralDestino: result.corralDestino,
            });
            setMoveStep(2);
        } catch (err) {
            setMoveError(
                err instanceof ApiError
                    ? err.message
                    : "No se pudo calcular la vista previa",
            );
        } finally {
            setMoveLoading(false);
        }
    }

    async function handleConfirmMove() {
        if (!token) return;

        setMoveError(null);
        setMoveSubmitting(true);
        try {
            await moveAnimalsMassRequest(token, buildMovePayload(false));
            refresh();
            resetMoveModal();
        } catch (err) {
            setMoveError(
                err instanceof ApiError
                    ? err.message
                    : "No se pudo ejecutar el movimiento masivo",
            );
        } finally {
            setMoveSubmitting(false);
        }
    }

    const totalCapacity = list?.items.reduce(
        (sum, corral) => sum + corral.capacidadMaxima,
        0,
    );
    const occupiedAnimals = list?.items.reduce(
        (sum, corral) => sum + corral.animalesActuales,
        0,
    );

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
                    <Button type="button" variant="outline" onClick={() => { setAssignNotice(null); setIsAssignOpen(true); }}>
                        <UserPlus className="h-4 w-4" />
                        Asignar animales
                    </Button>
                    <Button type="button" variant="outline" onClick={openMoveModal}>
                        <ArrowRightLeft className="h-4 w-4" />
                        Mover en Masa
                    </Button>
                    <Button type="button" onClick={() => setIsCreateOpen(true)}>
                        <Plus className="h-4 w-4" />
                        Agregar corral
                    </Button>
                </div>
            </div>

            {assignNotice && <p role="status" className="mt-4 rounded-md border border-primary/30 bg-primary/5 p-3 text-sm text-primary">{assignNotice}</p>}
            <AssignAnimalsDialog
                open={isAssignOpen}
                corrals={list?.items ?? []}
                onOpenChange={setIsAssignOpen}
                onAssigned={async (count) => {
                    setAssignNotice(`${count} animales asignados al corral.`);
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

                <div className="overflow-x-auto">
                    <DataTable
                        columns={columns}
                        data={list?.items ?? []}
                        isLoading={isLoading}
                        emptyMessage="No hay corrales registrados todavía."
                    />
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
                                        ? "Actualiza los datos del corral sin reducir su capacidad ocupada."
                                        : "Crea un nuevo corral para organizar tu ganado."}
                                </p>
                            </div>
                            <button
                                type="button"
                                className="text-muted-foreground transition hover:text-foreground"
                                onClick={() => { setIsCreateOpen(false); setEditingCorral(null); }}
                                aria-label="Cerrar"
                            >
                                ×
                            </button>
                        </div>

                        <form onSubmit={handleCreate} className="mt-6 flex flex-col gap-4">
                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor="nombre">Nombre</Label>
                                <Input
                                    id="nombre"
                                    required
                                    value={nombre}
                                    onChange={(event) => setNombre(event.target.value)}
                                    placeholder="Corral 1"
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="flex flex-col gap-1.5">
                                    <Label htmlFor="hectareas">Hectáreas (opcional)</Label>
                                    <Input
                                        id="hectareas"
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={hectareas}
                                        onChange={(event) => setHectareas(event.target.value)}
                                        placeholder="12.5"
                                    />
                                </div>

                                <div className="flex flex-col gap-1.5">
                                    <Label htmlFor="capacidadMaxima">Capacidad máxima</Label>
                                    {editingCorral && (
                                        <p className="text-xs text-muted-foreground">
                                            Actualmente hay {editingCorral.animalesActuales} animales asignados. La capacidad no puede ser menor.
                                        </p>
                                    )}
                                    <Input
                                        id="capacidadMaxima"
                                        type="number"
                                        min={editingCorral?.animalesActuales ?? 1}
                                        required
                                        value={capacidadMaxima}
                                        onChange={(event) => setCapacidadMaxima(event.target.value)}
                                        placeholder="120"
                                    />
                                </div>
                            </div>

                            {formError && <p className="text-sm text-destructive">{formError}</p>}

                            <div className="mt-2 flex justify-end gap-3">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => { setIsCreateOpen(false); setEditingCorral(null); }}
                                >
                                    Cancelar
                                </Button>
                                <Button type="submit" disabled={isSubmitting}>
                                    {isSubmitting ? "Guardando..." : editingCorral ? "Guardar cambios" : "Crear corral"}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {isMoveOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6">
                    <div className="w-full max-w-2xl rounded-2xl bg-background p-6 shadow-2xl ring-1 ring-border">
                        <div className="flex items-start justify-between gap-4 border-b pb-4">
                            <div>
                                <h2 className="text-xl font-semibold tracking-tight">
                                    Movimiento Masivo - Paso {moveStep} de 3
                                </h2>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    Selecciona filtros, revisa la vista previa y confirma el movimiento.
                                </p>
                            </div>
                            <button
                                type="button"
                                className="text-muted-foreground transition hover:text-foreground"
                                onClick={resetMoveModal}
                                aria-label="Cerrar"
                            >
                                ×
                            </button>
                        </div>

                        {moveStep === 1 && (
                            <div className="mt-6 flex flex-col gap-4">
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div className="flex flex-col gap-1.5 sm:col-span-2">
                                        <Label>Corral de origen</Label>
                                        <Select
                                            value={moveFilters.corralOrigen || ALL}
                                            onValueChange={(value) => {
                                                const selected = value ?? ALL;
                                                setMoveFilters((current) => ({
                                                    ...current,
                                                    corralOrigen: selected === ALL ? "" : selected,
                                                }))
                                            }
                                            }
                                        >
                                            <SelectTrigger className="w-full">
                                                <SelectValue placeholder="Selecciona un corral" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value={ALL}>Selecciona un corral</SelectItem>
                                                {list?.items.map((corral) => (
                                                    <SelectItem
                                                        key={corral.id}
                                                        value={corral.id}
                                                        label={corral.nombre}
                                                    >
                                                        {corral.nombre}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="flex flex-col gap-1.5">
                                        <Label>Sexo</Label>
                                        <Select
                                            value={moveFilters.sexo || ALL}
                                            onValueChange={(value) =>
                                                setMoveFilters((current) => ({
                                                    ...current,
                                                    sexo: value === ALL ? "" : (value as AnimalGender),
                                                }))
                                            }
                                        >
                                            <SelectTrigger className="w-full">
                                                <SelectValue placeholder="Todos" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value={ALL}>Todos</SelectItem>
                                                {GENDER_OPTIONS.map((value) => (
                                                    <SelectItem key={value} value={value}>
                                                        {GENDER_LABEL[value]}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="flex flex-col gap-1.5">
                                        <Label>Categoría</Label>
                                        <Select
                                            value={moveFilters.categoria || ALL}
                                            onValueChange={(value) =>
                                                setMoveFilters((current) => ({
                                                    ...current,
                                                    categoria: value === ALL ? "" : (value as AnimalCategory),
                                                }))
                                            }
                                        >
                                            <SelectTrigger className="w-full">
                                                <SelectValue placeholder="Todas" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value={ALL}>Todas</SelectItem>
                                                {CATEGORY_OPTIONS.map((value) => (
                                                    <SelectItem key={value} value={value}>
                                                        {CATEGORY_LABEL[value]}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="flex flex-col gap-1.5 sm:col-span-2">
                                        <Label>Corral destino</Label>
                                        <Select
                                            value={moveFilters.corralDestino || ALL}
                                            onValueChange={(value) => {
                                                const selected = value ?? ALL;
                                                setMoveFilters((current) => ({
                                                    ...current,
                                                    corralDestino: selected === ALL ? "" : selected,
                                                }))
                                            }
                                            }
                                        >
                                            <SelectTrigger className="w-full">
                                                <SelectValue placeholder="Selecciona un corral destino" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value={ALL}>Selecciona un corral destino</SelectItem>
                                                {list?.items.map((corral) => (
                                                    <SelectItem
                                                        key={corral.id}
                                                        value={corral.id}
                                                        label={corral.nombre}
                                                    >
                                                        {corral.nombre}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="flex flex-col gap-1.5">
                                        <Label htmlFor="edadMinima">Edad mínima (meses)</Label>
                                        <Input
                                            id="edadMinima"
                                            type="number"
                                            min="0"
                                            value={moveFilters.edadMinima}
                                            onChange={(event) =>
                                                setMoveFilters((current) => ({
                                                    ...current,
                                                    edadMinima: event.target.value,
                                                }))
                                            }
                                            placeholder="0"
                                        />
                                    </div>

                                    <div className="flex flex-col gap-1.5">
                                        <Label htmlFor="edadMaxima">Edad máxima (meses)</Label>
                                        <Input
                                            id="edadMaxima"
                                            type="number"
                                            min="0"
                                            value={moveFilters.edadMaxima}
                                            onChange={(event) =>
                                                setMoveFilters((current) => ({
                                                    ...current,
                                                    edadMaxima: event.target.value,
                                                }))
                                            }
                                            placeholder="Sin límite"
                                        />
                                    </div>
                                </div>

                                {moveError && <p className="text-sm text-destructive">{moveError}</p>}

                                <div className="flex justify-end gap-3">
                                    <Button type="button" variant="outline" onClick={resetMoveModal}>
                                        Cancelar
                                    </Button>
                                    <Button type="button" disabled={moveLoading} onClick={handlePreviewMove}>
                                        {moveLoading ? "Calculando..." : "Vista Previa"}
                                    </Button>
                                </div>
                            </div>
                        )}

                        {moveStep === 2 && moveResult && (
                            <div className="mt-6 flex flex-col gap-5">
                                <Card>
                                    <CardContent className="flex items-center justify-between">
                                        <div>
                                            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                                Animales que coinciden
                                            </p>
                                            <div className="mt-2 flex items-baseline gap-2">
                                                <span className="text-2xl font-semibold">{moveResult.matched}</span>
                                                <span className="text-xs font-medium text-primary">animales</span>
                                            </div>
                                        </div>
                                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
                                            <ArrowRightLeft className="h-5 w-5" />
                                        </div>
                                    </CardContent>
                                </Card>

                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <Card size="sm">
                                        <CardContent>
                                            <p className="text-xs uppercase tracking-wide text-muted-foreground">
                                                Origen
                                            </p>
                                            <p className="mt-2 font-medium">{moveResult.corralOrigen?.nombre}</p>
                                            <p className="text-sm text-muted-foreground">
                                                {moveResult.corralOrigen?.animalesActuales} ocupadas · {moveResult.corralOrigen?.capacidadDisponible} libres
                                            </p>
                                        </CardContent>
                                    </Card>

                                    <Card size="sm">
                                        <CardContent>
                                            <p className="text-xs uppercase tracking-wide text-muted-foreground">
                                                Destino
                                            </p>
                                            <p className="mt-2 font-medium">{moveResult.corralDestino?.nombre}</p>
                                            <p className="text-sm text-muted-foreground">
                                                {moveResult.corralDestino?.animalesActuales} ocupadas · {moveResult.corralDestino?.capacidadDisponible} libres
                                            </p>
                                        </CardContent>
                                    </Card>
                                </div>

                                <div className="flex justify-between gap-3">
                                    <Button type="button" variant="outline" onClick={() => setMoveStep(1)}>
                                        Volver
                                    </Button>
                                    <Button type="button" onClick={() => setMoveStep(3)}>
                                        Confirmar movimiento
                                    </Button>
                                </div>
                            </div>
                        )}

                        {moveStep === 3 && moveResult && (
                            <div className="mt-6 flex flex-col gap-5">
                                <div className="rounded-xl border bg-muted/30 p-4">
                                    <p className="text-sm text-muted-foreground">
                                        Vas a mover <span className="font-semibold text-foreground">{moveResult.matched}</span> animales desde <span className="font-semibold text-foreground">{moveResult.corralOrigen?.nombre}</span> hacia <span className="font-semibold text-foreground">{moveResult.corralDestino?.nombre}</span>.
                                    </p>
                                </div>

                                {moveError && <p className="text-sm text-destructive">{moveError}</p>}

                                <div className="flex justify-between gap-3">
                                    <Button type="button" variant="outline" onClick={() => setMoveStep(2)}>
                                        Volver
                                    </Button>
                                    <Button type="button" disabled={moveSubmitting} onClick={handleConfirmMove}>
                                        {moveSubmitting ? "Moviendo..." : "Confirmar"}
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
