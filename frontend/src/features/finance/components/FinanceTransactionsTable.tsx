"use client";

import { useState } from "react";
import { EllipsisVertical, Pencil, Trash2 } from "lucide-react";
import { T, useT } from "@/i18n/LanguageProvider";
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

    function registeredByLabel(transaction: FinanceTransaction) {
        return transaction.registeredById === currentUserId
            ? translate("Tú")
            : transaction.registeredById.slice(0, 8);
    }

    if (isLoading) {
        return (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                <T text="Cargando movimientos..." />
            </p>
        );
    }

    if (transactions.length === 0) {
        return (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                <T text="No hay movimientos en este período." />
            </p>
        );
    }

    return (
        <>
            <div className="hidden overflow-x-auto md:block">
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
                        {transactions.map((transaction) => {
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
                                        {registeredByLabel(transaction)}
                                    </td>
                                    {(canWrite || canDelete) && (
                                        <td className="px-4 py-3">
                                            <div className="flex justify-end">
                                                <TransactionActionsMenu
                                                    canWrite={canWrite}
                                                    canDelete={canDelete}
                                                    onEdit={() => onEdit(transaction)}
                                                    onDelete={() => {
                                                        setDeleteError(null);
                                                        setPendingDelete(transaction);
                                                    }}
                                                />
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            <ul className="divide-y md:hidden">
                {transactions.map((transaction) => {
                    const isIncome = transaction.type === "INGRESO";
                    return (
                        <li key={transaction.id} className="space-y-3 p-3">
                            <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                    <p className="text-[11px] text-muted-foreground">
                                        {formatFinanceDate(transaction.date, locale)}
                                    </p>
                                    <p className="mt-0.5 truncate text-sm font-medium capitalize">
                                        {transaction.category}
                                    </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                    <span
                                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${isIncome ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"}`}
                                    >
                                        {isIncome ? <T text="Ingreso" /> : <T text="Gasto" />}
                                    </span>
                                    {(canWrite || canDelete) && (
                                        <TransactionActionsMenu
                                            canWrite={canWrite}
                                            canDelete={canDelete}
                                            onEdit={() => onEdit(transaction)}
                                            onDelete={() => {
                                                setDeleteError(null);
                                                setPendingDelete(transaction);
                                            }}
                                        />
                                    )}
                                </div>
                            </div>

                            <p
                                className={`text-base font-semibold tabular-nums ${isIncome ? "text-primary" : "text-destructive"}`}
                            >
                                {isIncome ? "+" : "−"}
                                {formatMoney(Number(transaction.amount), transaction.currency, locale)}
                            </p>

                            <div className="grid grid-cols-2 gap-2 text-xs">
                                <div>
                                    <p className="text-[11px] text-muted-foreground">
                                        <T text="Descripción" />
                                    </p>
                                    <p className="break-words text-muted-foreground">
                                        {transaction.description?.trim() || "—"}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-[11px] text-muted-foreground">
                                        <T text="Registró" />
                                    </p>
                                    <p className="text-muted-foreground">
                                        {registeredByLabel(transaction)}
                                    </p>
                                </div>
                            </div>
                        </li>
                    );
                })}
            </ul>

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
                    <DialogFooter className="flex-col gap-2 sm:flex-row">
                        <Button
                            type="button"
                            variant="outline"
                            className="w-full sm:w-auto"
                            disabled={deleting}
                            onClick={() => setPendingDelete(null)}
                        >
                            <T text="Cancelar" />
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            className="w-full sm:w-auto"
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

function TransactionActionsMenu({
    canWrite,
    canDelete,
    onEdit,
    onDelete,
}: {
    canWrite: boolean;
    canDelete: boolean;
    onEdit: () => void;
    onDelete: () => void;
}) {
    const translate = useT();

    if (!canWrite && !canDelete) return null;

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                aria-label={translate("Acciones")}
                title={translate("Acciones")}
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
            >
                <EllipsisVertical className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-36">
                {canWrite && (
                    <DropdownMenuItem onClick={onEdit}>
                        <Pencil />
                        <T text="Editar" />
                    </DropdownMenuItem>
                )}
                {canDelete && (
                    <DropdownMenuItem variant="destructive" onClick={onDelete}>
                        <Trash2 />
                        <T text="Eliminar" />
                    </DropdownMenuItem>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
