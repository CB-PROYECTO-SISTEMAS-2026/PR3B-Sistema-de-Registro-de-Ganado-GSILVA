"use client";
import { T, useT } from "@/i18n/LanguageProvider";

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
  highlightedNoveltyId?: string | null;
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
  highlightedNoveltyId,
  onEdit,
  onDelete,
  isLoading = false,
}: NoveltyTableProps) {
  const translate = useT();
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
    return (
      <div className="py-10 text-center text-sm text-muted-foreground">
        <T text="Cargando novedades..." />
      </div>
    );
  }

  if (!novelties || novelties.length === 0) {
    return (
      <Card className="border-border bg-card p-10 text-center">
        <p className="text-sm text-muted-foreground">
          <T text="No hay novedades registradas" />
        </p>
      </Card>
    );
  }

  return (
    <div className="overflow-x-auto px-2 py-2 md:px-4 md:py-3">
      <table className="w-full text-sm">
        <thead className="border-b border-border bg-muted/40 text-foreground">
          <tr>
            <th className="px-4 py-3 text-left font-semibold">
              <T text="Título" />
            </th>
            <th className="px-4 py-3 text-left font-semibold">
              <T text="Tipo" />
            </th>
            <th className="px-4 py-3 text-left font-semibold">
              <T text="Ubicación" />
            </th>
            <th className="px-4 py-3 text-left font-semibold">
              <T text="Reportado por" />
            </th>
            <th className="px-4 py-3 text-left font-semibold">
              <T text="Fecha" />
            </th>
            {(canEdit || canDelete) && (
              <th className="px-4 py-3 text-center font-semibold">
                <T text="Acciones" />
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {novelties.map((novelty) => (
            <tr
              key={novelty.id}
              id={`novelty-${novelty.id}`}
              tabIndex={-1}
              className={[
                "border-b border-border transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                highlightedNoveltyId === novelty.id
                  ? "bg-primary/10 ring-1 ring-inset ring-primary/40"
                  : "",
              ].join(" ")}
            >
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
                  {translate(NOVELTY_TYPE_LABELS[novelty.type])}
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
              {((canEdit && (canEditAll || novelty.userId === currentUserId)) ||
                canDelete) && (
                  <td className="px-4 py-3 text-center">
                    <div className="flex justify-center gap-2">
                      {canEdit &&
                        (canEditAll || novelty.userId === currentUserId) && (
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
          <DialogTitle>
            <T text="Eliminar novedad" />
          </DialogTitle>
          <DialogDescription>
            <T text="¿Eliminar esta novedad? Esta acción no se puede deshacer" />
          </DialogDescription>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPendingDeleteId(null)}
              disabled={deletingId !== null}
            >
              <T text="Cancelar" />
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void handleDelete()}
              disabled={deletingId !== null}
            >
              {deletingId !== null ? "Eliminando..." : translate("Eliminar")}
            </Button>
          </DialogFooter>
        </DialogPopup>
      </Dialog>
    </div>
  );
}
