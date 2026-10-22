"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogDescription,
    DialogFooter,
    DialogPopup,
    DialogTitle,
} from "@/components/ui/dialog";
import { Trash2, Pencil } from "lucide-react";
import { Novelty, NoveltyType } from "../api";
import { formatDate } from "@/lib/utils";

interface NoveltyTableProps {
    novelties: Novelty[];
    canEdit?: boolean;
    canEditAll?: boolean;
    canDelete?: boolean;
    currentUserId?: string;
    onEdit?: (novelty: Novelty) => void;
    onDelete?: (id: string) => void;
    isLoading?: boolean;
}

const NOVELTY_TYPE_LABELS: Record<NoveltyType, string> = {
    PATRULLAJE: "Patrullaje",
    INTRUSION: "Intrusión",
    INCIDENTE: "Incidente",
    MANTENIMIENTO: "Mantenimiento",
    OTRO: "Otro",
};

export function NoveltyTable({
    novelties,
    canEdit = false,
    canEditAll = false,
    canDelete = false,
    currentUserId,
    onEdit,
    onDelete,
    isLoading = false,
}: NoveltyTableProps) {
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

    const handleDelete = async () => {
        if (!pendingDeleteId) return;

        const id = pendingDeleteId;
        setDeletingId(id);
        try {
            await onDelete?.(id);
        } finally {
            setDeletingId(null);
            setPendingDeleteId(null);
        }
    };

    if (isLoading) {
        return <div className="py-10 text-center text-sm text-muted-foreground">Cargando novedades...</div>;
    }

    if (!novelties || novelties.length === 0) {
        return (
            <Card className="border-border bg-card p-10 text-center">
                <p className="text-sm text-muted-foreground">No hay novedades registradas</p>
            </Card>
        );
    }

    return (
        <div className="overflow-x-auto px-2 py-2 md:px-4 md:py-3">
            <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/40 text-foreground">
                    <tr>
                        <th className="px-4 py-3 text-left font-semibold">Título</th>
                        <th className="px-4 py-3 text-left font-semibold">Tipo</th>
                        <th className="px-4 py-3 text-left font-semibold">Ubicación</th>
                        <th className="px-4 py-3 text-left font-semibold">Reportado por</th>
                        <th className="px-4 py-3 text-left font-semibold">Fecha</th>
                        {(canEdit || canDelete) && (
                            <th className="px-4 py-3 text-center font-semibold">Acciones</th>
                        )}
                    </tr>
                </thead>
                <tbody>
                    {novelties.map((novelty) => (
                        <tr key={novelty.id} className="border-b border-border transition-colors hover:bg-muted/30">
                            <td className="px-4 py-3">
                                <div className="font-medium">{novelty.title}</div>
                                {novelty.description && (
                                    <div className="line-clamp-2 pt-1 text-xs text-muted-foreground">
                                        {novelty.description}
                                    </div>
                                )}
                            </td>
                            <td className="px-4 py-3">
                                <span className="inline-block rounded-full border border-border bg-accent px-2.5 py-1 text-xs text-accent-foreground">
                                    {NOVELTY_TYPE_LABELS[novelty.type]}
                                </span>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                                {novelty.location || "-"}
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                                {novelty.User.firstName} {novelty.User.lastName}
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                                {formatDate(novelty.registerDate)}
                            </td>
                            {((canEdit && (canEditAll || novelty.userId === currentUserId)) || canDelete) && (
                                <td className="px-4 py-3 text-center">
                                    <div className="flex justify-center gap-2">
                                        {canEdit && (canEditAll || novelty.userId === currentUserId) && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => onEdit?.(novelty)}
                                            >
                                                <Pencil className="w-4 h-4" />
                                            </Button>
                                        )}
                                        {canDelete && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => setPendingDeleteId(novelty.id)}
                                                disabled={deletingId === novelty.id}
                                                className="text-destructive hover:text-destructive"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        )}
                                    </div>
                                </td>
                            )}
                        </tr>
                    ))}
                </tbody>
            </table>

            <Dialog
                open={pendingDeleteId !== null}
                onOpenChange={(open) => {
                    if (!open && !deletingId) setPendingDeleteId(null);
                }}
            >
                <DialogPopup className="max-w-md border-border bg-card">
                    <DialogTitle>Eliminar novedad</DialogTitle>
                    <DialogDescription>
                        ¿Eliminar esta novedad? Esta acción no se puede deshacer
                    </DialogDescription>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setPendingDeleteId(null)}
                            disabled={deletingId !== null}
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={() => void handleDelete()}
                            disabled={deletingId !== null}
                        >
                            {deletingId !== null ? "Eliminando..." : "Eliminar"}
                        </Button>
                    </DialogFooter>
                </DialogPopup>
            </Dialog>
        </div>
    );
}
