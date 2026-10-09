"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Plus } from "lucide-react";
import { ApiError } from "@/lib/api/client";
import {
    listNovelties,
    createNovelty,
    updateNovelty,
    deleteNovelty,
    Novelty,
    NoveltyType,
    CreateNoveltyRequest,
    UpdateNoveltyRequest,
} from "@/features/novelties/api";
import { NoveltyTable } from "@/features/novelties/components/NoveltyTable";
import { NoveltyDialog } from "@/features/novelties/components/NoveltyDialog";
import { NoveltyFilters } from "@/features/novelties/components/NoveltyFilters";

export default function NovedadesPage() {
    const { user, token } = useAuth();
    const [novelties, setNovelties] = useState<Novelty[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingNovelty, setEditingNovelty] = useState<Novelty | undefined>();
    const [submitting, setSubmitting] = useState(false);

    // Filtros
    const [filterType, setFilterType] = useState<NoveltyType | undefined>();
    const [filterFrom, setFilterFrom] = useState<string | undefined>();
    const [filterTo, setFilterTo] = useState<string | undefined>();

    // Determinar permisos basados en rol
    const canCreate =
        user?.role === "OWNER" ||
        user?.role === "WORKER" ||
        user?.role === "VETERINARIAN";
    const canEdit =
        user?.role === "OWNER" ||
        user?.role === "WORKER" ||
        user?.role === "VETERINARIAN";
    const canDelete = user?.role === "OWNER";

    // Cargar novedades
    const loadNovelties = async () => {
        if (!token) return;
        setLoading(true);
        setError(null);
        try {
            const response = await listNovelties(token, {
                type: filterType,
                from: filterFrom,
                to: filterTo,
            });
            setNovelties(response.items);
        } catch (err) {
            const apiError = err as ApiError;
            setError(
                apiError?.message || "Error al cargar las novedades"
            );
        } finally {
            setLoading(false);
        }
    };

    // Cargar al montar y cuando cambian filtros
    useEffect(() => {
        loadNovelties();
    }, [token, filterType, filterFrom, filterTo]);

    // Crear novedad
    const handleCreate = async (data: CreateNoveltyRequest) => {
        if (!token) return;
        setSubmitting(true);
        try {
            await createNovelty(token, data);
            await loadNovelties();
        } catch (err) {
            const apiError = err as ApiError;
            alert(apiError?.message || "Error al crear la novedad");
        } finally {
            setSubmitting(false);
        }
    };

    // Actualizar novedad
    const handleUpdate = async (data: UpdateNoveltyRequest) => {
        if (!token || !editingNovelty) return;
        setSubmitting(true);
        try {
            await updateNovelty(token, editingNovelty.id, data);
            setEditingNovelty(undefined);
            await loadNovelties();
        } catch (err) {
            const apiError = err as ApiError;
            alert(apiError?.message || "Error al actualizar la novedad");
        } finally {
            setSubmitting(false);
        }
    };

    const handleDialogSubmit = async (
        data: CreateNoveltyRequest | UpdateNoveltyRequest
    ) => {
        if (editingNovelty) {
            await handleUpdate(data as UpdateNoveltyRequest);
            return;
        }
        await handleCreate(data as CreateNoveltyRequest);
    };

    // Eliminar novedad
    const handleDelete = async (id: string) => {
        if (!token) return;
        try {
            await deleteNovelty(token, id);
            await loadNovelties();
        } catch (err) {
            const apiError = err as ApiError;
            alert(apiError?.message || "Error al eliminar la novedad");
        }
    };

    // Abrir diálogo de edición
    const handleEdit = (novelty: Novelty) => {
        setEditingNovelty(novelty);
        setDialogOpen(true);
    };

    // Limpiar filtros
    const handleResetFilters = () => {
        setFilterType(undefined);
        setFilterFrom(undefined);
        setFilterTo(undefined);
    };

    return (
        <div className="mx-auto max-w-6xl space-y-6 p-6">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <p className="text-sm text-muted-foreground">Seguridad y mantenimiento</p>
                    <h1 className="text-3xl font-semibold tracking-tight">Novedades de la Granja</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Registra y consulta el historial de patrullajes e incidentes
                    </p>
                </div>
                {canCreate && (
                    <Button
                        onClick={() => {
                            setEditingNovelty(undefined);
                            setDialogOpen(true);
                        }}
                    >
                        <Plus className="w-4 h-4 mr-2" />
                        Nueva Novedad
                    </Button>
                )}
            </div>

            {/* Error */}
            {error && (
                <Card className="border-destructive/40 bg-destructive/10 p-4">
                    <p className="text-sm text-destructive">{error}</p>
                </Card>
            )}

            {/* Filtros */}
            <NoveltyFilters
                type={filterType}
                onTypeChange={setFilterType}
                from={filterFrom}
                onFromChange={setFilterFrom}
                to={filterTo}
                onToChange={setFilterTo}
                onReset={handleResetFilters}
            />

            {/* Tabla */}
            <Card className="overflow-hidden border-border bg-card p-0">
                <NoveltyTable
                    novelties={novelties}
                    currentUserId={user?.id}
                    canEdit={canEdit}
                    canEditAll={user?.role === "OWNER"}
                    canDelete={canDelete}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                    isLoading={loading}
                />
            </Card>

            {/* Diálogo crear/editar */}
            <NoveltyDialog
                open={dialogOpen}
                novelty={editingNovelty}
                onOpenChange={setDialogOpen}
                onSubmit={handleDialogSubmit}
                isLoading={submitting}
            />
        </div>
    );
}
