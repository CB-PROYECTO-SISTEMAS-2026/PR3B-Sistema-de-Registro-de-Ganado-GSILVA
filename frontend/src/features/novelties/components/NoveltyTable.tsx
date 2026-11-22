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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EllipsisVertical, Trash2, Pencil } from "lucide-react";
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

  const canManage = (novelty: Novelty) =>
    (canEdit && (canEditAll || novelty.userId === currentUserId)) || canDelete;

  if (isLoading) {
    return (
      <div className="py-10 text-center text-sm text-muted-foreground">
        <T text="Cargando novedades..." />
      </div>
    );
  }

  if (!novelties || novelties.length === 0) {
    return (
      <Card className="border-border bg-card p-6 text-center sm:p-10">
        <p className="text-sm text-muted-foreground">
          <T text="No hay novedades registradas" />
        </p>
      </Card>
    );
  }

  return (
    <div className="px-2 py-2 md:px-4 md:py-3">
      <div className="hidden overflow-x-auto md:block">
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
                <th className="px-4 py-3 text-right font-semibold">
                  <T text="Acciones" />
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {novelties.map((novelty) => (
              <tr
                key={novelty.id}
                data-novelty-id={novelty.id}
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
                {canManage(novelty) && (
                  <td className="px-4 py-3">
                    <div className="flex justify-end">
                      <NoveltyActionsMenu
                        novelty={novelty}
                        canEdit={
                          !!canEdit &&
                          (canEditAll || novelty.userId === currentUserId)
                        }
                        canDelete={!!canDelete}
                        deleting={deletingId === novelty.id}
                        onEdit={onEdit}
                        onDelete={() => setPendingDeleteId(novelty.id)}
                      />
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y md:hidden">
        {novelties.map((novelty) => (
          <li
            key={novelty.id}
            data-novelty-id={novelty.id}
            tabIndex={-1}
            className={[
              "space-y-3 p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              highlightedNoveltyId === novelty.id
                ? "bg-primary/10 ring-1 ring-inset ring-primary/40"
                : "",
            ].join(" ")}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium">{novelty.title}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {formatDate(novelty.registerDate)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="rounded-full border border-border bg-accent px-2 py-0.5 text-[11px] text-accent-foreground">
                  {translate(NOVELTY_TYPE_LABELS[novelty.type])}
                </span>
                {canManage(novelty) && (
                  <NoveltyActionsMenu
                    novelty={novelty}
                    canEdit={
                      !!canEdit &&
                      (canEditAll || novelty.userId === currentUserId)
                    }
                    canDelete={!!canDelete}
                    deleting={deletingId === novelty.id}
                    onEdit={onEdit}
                    onDelete={() => setPendingDeleteId(novelty.id)}
                  />
                )}
              </div>
            </div>

            {novelty.description && (
              <p className="line-clamp-3 text-xs text-muted-foreground">
                {novelty.description}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <p className="text-[11px] text-muted-foreground">
                  <T text="Ubicación" />
                </p>
                <p className="break-words">{novelty.location || "-"}</p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">
                  <T text="Reportado por" />
                </p>
                <p className="break-words">
                  {novelty.User.firstName} {novelty.User.lastName}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ul>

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
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              onClick={() => setPendingDeleteId(null)}
              disabled={deletingId !== null}
            >
              <T text="Cancelar" />
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="w-full sm:w-auto"
              onClick={() => void handleDelete()}
              disabled={deletingId !== null}
            >
              {deletingId !== null
                ? translate("Eliminando...")
                : translate("Eliminar")}
            </Button>
          </DialogFooter>
        </DialogPopup>
      </Dialog>
    </div>
  );
}

function NoveltyActionsMenu({
  novelty,
  canEdit,
  canDelete,
  deleting,
  onEdit,
  onDelete,
}: {
  novelty: Novelty;
  canEdit: boolean;
  canDelete: boolean;
  deleting: boolean;
  onEdit?: (novelty: Novelty) => void;
  onDelete: () => void;
}) {
  const translate = useT();

  if (!canEdit && !canDelete) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${translate("Acciones")} · ${novelty.title}`}
        title={translate("Acciones")}
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <EllipsisVertical className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-36">
        {canEdit && (
          <DropdownMenuItem onClick={() => onEdit?.(novelty)}>
            <Pencil />
            <T text="Editar" />
          </DropdownMenuItem>
        )}
        {canDelete && (
          <DropdownMenuItem
            variant="destructive"
            disabled={deleting}
            onClick={onDelete}
          >
            <Trash2 />
            <T text="Eliminar" />
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
