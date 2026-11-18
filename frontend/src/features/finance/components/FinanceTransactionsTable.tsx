"use client";

import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { T, useT } from "@/i18n/LanguageProvider";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogDescription,
    DialogFooter,
    DialogPopup,
    DialogTitle,
} from "@/components/ui/dialog";
import type { FinanceTransaction } from "../api";
import { formatFinanceDate, formatMoney } from "../format";

interface FinanceTransactionsTableProps {
    transactions: FinanceTransaction[];
    isLoading: boolean;
    canWrite: boolean;
    canDelete: boolean;
    currentUserId?: string;
    locale: string;
    onEdit: (transaction: FinanceTransaction) => void;
    onDelete: (id: string) => Promise<void>;
}

export function FinanceTransactionsTable({
    transactions,
    isLoading,
    canWrite,
    canDelete,
    currentUserId,
    locale,
    onEdit,
    onDelete,
}: FinanceTransactionsTableProps) {
    const translate = useT();
    const [pendingDelete, setPendingDelete] = useState<FinanceTransaction | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    async function confirmDelete() {
        if (!pendingDelete) return;
        setDeleting(true);
        setDeleteError(null);
        try {
            await onDelete(pendingDelete.id);
            setPendingDelete(null);
        } catch (error) {
            setDeleteError(
                error instanceof Error ? error.message : translate("No se pudo eliminar el movimiento."),
            );
        } finally {
            setDeleting(false);
        }
    }

    return (
        <>
            <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                    <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                        <tr>
                            <th className="px-4 py-3 text-left font-medium"><T text="Fecha" /></th>
                            <th className="px-4 py-3 text-left font-medium"><T text="Tipo" /></th>
                            <th className="px-4 py-3 text-left font-medium"><T text="Categoría" /></th>
                            <th className="px-4 py-3 text-right font-medium"><T text="Monto" /></th>
                            <th className="px-4 py-3 text-left font-medium"><T text="Descripción" /></th>
                            <th className="px-4 py-3 text-left font-medium"><T text="Registró" /></th>
                            {(canWrite || canDelete) && (
                                <th className="px-4 py-3 text-right font-medium"><T text="Acciones" /></th>
                            )}
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading ? (
                            <tr>
                                <td
                                    colSpan={canWrite || canDelete ? 7 : 6}
                                    className="px-4 py-10 text-center text-muted-foreground"
                                >
                                    <T text="Cargando movimientos..." />
                                </td>
                            </tr>
                        ) : transactions.length === 0 ? (
                            <tr>
                                <td
                                    colSpan={canWrite || canDelete ? 7 : 6}
                                    className="px-4 py-10 text-center text-muted-foreground"
                                >
                                    <T text="No hay movimientos en este período." />
                                </td>
                            </tr>
                        ) : (
                            transactions.map((transaction) => {
                                const isIncome = transaction.type === "INGRESO";
                                return (
                                    <tr key={transaction.id} className="border-b border-border last:border-0">
                                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                                            {formatFinanceDate(transaction.date, locale)}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span
                                                className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${isIncome ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"}`}
                                            >
                                                {isIncome ? <T text="Ingreso" /> : <T text="Gasto" />}
                                            </span>
                                        </td>
                                        <td className="max-w-48 truncate px-4 py-3 font-medium capitalize">
                                            {transaction.category}
                                        </td>
                                        <td
                                            className={`whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums ${isIncome ? "text-primary" : "text-destructive"}`}
                                        >
                                            {isIncome ? "+" : "−"}
                                            {formatMoney(Number(transaction.amount), transaction.currency, locale)}
                                        </td>
                                        <td className="max-w-56 truncate px-4 py-3 text-muted-foreground">
                                            {transaction.description?.trim() || "—"}
                                        </td>
                                        <td
                                            className="max-w-32 truncate px-4 py-3 text-muted-foreground"
                                            title={transaction.registeredById}
                                        >
                                            {transaction.registeredById === currentUserId
                                                ? translate("Tú")
                                                : transaction.registeredById.slice(0, 8)}
                                        </td>
                                        {(canWrite || canDelete) && (
                                            <td className="px-4 py-3">
                                                <div className="flex justify-end gap-1">
                                                    {canWrite && (
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon-sm"
                                                            title={translate("Editar movimiento")}
                                                            aria-label={translate("Editar movimiento")}
                                                            onClick={() => onEdit(transaction)}
                                                        >
                                                            <Pencil aria-hidden="true" />
                                                        </Button>
                                                    )}
                                                    {canDelete && (
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon-sm"
                                                            title={translate("Eliminar movimiento")}
                                                            aria-label={translate("Eliminar movimiento")}
                                                            className="text-destructive hover:text-destructive"
                                                            onClick={() => {
                                                                setDeleteError(null);
                                                                setPendingDelete(transaction);
                                                            }}
                                                        >
                                                            <Trash2 aria-hidden="true" />
                                                        </Button>
                                                    )}
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>

            <Dialog
                open={pendingDelete !== null}
                onOpenChange={(open) => {
                    if (!open && !deleting) setPendingDelete(null);
                }}
            >
                <DialogPopup className="max-w-md border-border bg-card">
                    <DialogTitle><T text="Eliminar movimiento" /></DialogTitle>
                    <DialogDescription>
                        <T text="¿Quieres eliminar este movimiento? Esta acción no se puede deshacer." />
                    </DialogDescription>
                    {deleteError && (
                        <p role="alert" className="mt-3 text-sm text-destructive">{deleteError}</p>
                    )}
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={deleting}
                            onClick={() => setPendingDelete(null)}
                        >
                            <T text="Cancelar" />
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={deleting}
                            onClick={() => void confirmDelete()}
                        >
                            {deleting ? translate("Eliminando...") : translate("Eliminar")}
                        </Button>
                    </DialogFooter>
                </DialogPopup>
            </Dialog>
        </>
    );
}