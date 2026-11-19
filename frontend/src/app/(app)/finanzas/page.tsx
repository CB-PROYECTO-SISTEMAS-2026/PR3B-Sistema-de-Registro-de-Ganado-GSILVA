"use client";
import { hasPermission } from "@/features/auth/permissions";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { T, useT } from "@/i18n/LanguageProvider";
import { useLocale } from "next-intl";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { ApiError } from "@/lib/api/client";
import {
    createFinanceCategory,
    createTransaction,
    deleteTransaction,
    getFinanceCategories,
    getFinanceSummary,
    listTransactions,
    updateTransaction,
    type FinanceCategoriesResponse,
    type FinanceCategoryOption,
    type FinanceFilters,
    type FinanceSummary,
    type FinanceTransaction,
    type FinanceTransactionPayload,
    type FinanceType,
} from "@/features/finance/api";
import { FinanceFilters as FinanceFiltersPanel } from "@/features/finance/components/FinanceFilters";
import { FinanceMonthlyChart } from "@/features/finance/components/FinanceMonthlyChart";
import { FinanceSummaryCards } from "@/features/finance/components/FinanceSummaryCards";
import { FinanceTransactionDialog } from "@/features/finance/components/FinanceTransactionDialog";
import { FinanceTransactionsTable } from "@/features/finance/components/FinanceTransactionsTable";

function apiErrorMessage(error: unknown, fallback: string) {
    return error instanceof ApiError || error instanceof Error
        ? error.message
        : fallback;
}

function apiDate(value: string, endOfDay = false) {
    if (!value) return undefined;
    return `${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`;
}

export default function FinancePage() {
    const translate = useT();
    const locale = useLocale();
    const { token, user, isLoading: authLoading } = useAuth();
    const canRead = hasPermission(user, "finanzas:read");
    const canWrite = hasPermission(user, "finanzas:write");
    const canDelete = hasPermission(user, "finanzas:delete");

    const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
    const [summary, setSummary] = useState<FinanceSummary | null>(null);
    const [categoryData, setCategoryData] = useState<FinanceCategoriesResponse>({
        predefined: [],
        own: [],
    });
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [type, setType] = useState<FinanceType | "">("");
    const [category, setCategory] = useState("");
    const [loading, setLoading] = useState(true);
    const [categoryLoading, setCategoryLoading] = useState(true);
    const [pageError, setPageError] = useState<string | null>(null);
    const [categoryError, setCategoryError] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingTransaction, setEditingTransaction] =
        useState<FinanceTransaction | null>(null);

    useEffect(() => {
        if (!token || !canRead) {
            setLoading(false);
            return;
        }

        let active = true;
        setLoading(true);
        setPageError(null);
        const filters: FinanceFilters = {
            from: apiDate(from),
            to: apiDate(to, true),
            ...(type ? { type } : {}),
            ...(category ? { category } : {}),
        };

        void Promise.all([
            listTransactions(token, filters),
            getFinanceSummary(token, { from: filters.from, to: filters.to }),
        ])
            .then(([nextTransactions, nextSummary]) => {
                if (!active) return;
                setTransactions(nextTransactions);
                setSummary(nextSummary);
            })
            .catch((error: unknown) => {
                if (active) {
                    setPageError(
                        apiErrorMessage(error, "No se pudo cargar la información financiera."),
                    );
                }
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [token, canRead, from, to, type, category, reloadKey]);

    useEffect(() => {
        if (!token || !canRead) {
            setCategoryLoading(false);
            return;
        }

        let active = true;
        setCategoryLoading(true);
        void getFinanceCategories(token)
            .then((response) => {
                if (active) {
                    setCategoryData(response);
                    setCategoryError(null);
                }
            })
            .catch((error: unknown) => {
                if (active) {
                    setCategoryError(
                        apiErrorMessage(error, "No se pudieron cargar las categorías."),
                    );
                }
            })
            .finally(() => {
                if (active) setCategoryLoading(false);
            });

        return () => {
            active = false;
        };
    }, [token, canRead, reloadKey]);

    const categories: FinanceCategoryOption[] = [
        ...categoryData.predefined,
        ...categoryData.own.map(({ type: ownType, name }) => ({
            type: ownType,
            name,
        })),
    ];

    function openCreate() {
        setEditingTransaction(null);
        setIsDialogOpen(true);
    }

    function openEdit(transaction: FinanceTransaction) {
        setEditingTransaction(transaction);
        setIsDialogOpen(true);
    }

    async function handleSave(payload: FinanceTransactionPayload) {
        if (!token) throw new Error(translate("Tu sesión expiró. Inicia sesión nuevamente."));
        if (editingTransaction) {
            await updateTransaction(token, editingTransaction.id, payload);
        } else {
            await createTransaction(token, payload);
        }
        setReloadKey((value) => value + 1);
    }

    async function handleCreateCategory(categoryType: FinanceType, name: string) {
        if (!token) throw new Error(translate("Tu sesión expiró. Inicia sesión nuevamente."));
        const created = await createFinanceCategory(token, {
            type: categoryType,
            name,
        });
        setCategoryData((current) => ({
            ...current,
            own: [...current.own.filter((item) => item.id !== created.id), created],
        }));
    }

    async function handleDelete(id: string) {
        if (!token) throw new Error(translate("Tu sesión expiró. Inicia sesión nuevamente."));
        await deleteTransaction(token, id);
        setReloadKey((value) => value + 1);
    }

    if (authLoading) {
        return (
            <div className="mx-auto max-w-7xl px-4 py-8 text-sm text-muted-foreground sm:px-6 sm:py-10">
                <T text="Cargando finanzas..." />
            </div>
        );
    }

    if (!canRead) {
        return (
            <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
                <p role="alert" className="text-sm text-destructive">
                    <T text="No tienes permiso para consultar las finanzas de la granja." />
                </p>
            </div>
        );
    }

    return (
        <main className="mx-auto max-w-7xl space-y-4 px-4 py-6 sm:space-y-6 sm:px-6 sm:py-8">
            <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-4">
                <div className="min-w-0">
                    <h1 className="text-lg font-semibold tracking-tight sm:text-xl md:text-2xl">
                        <T text="Finanzas" />
                    </h1>
                    <p className="mt-1 max-w-2xl text-xs text-muted-foreground sm:text-sm">
                        <T text="Consulta y registra los ingresos y gastos de tu granja." />
                    </p>
                </div>
                {canWrite && (
                    <Button
                        type="button"
                        size="sm"
                        className="h-8 w-full text-xs sm:text-sm md:w-auto"
                        onClick={openCreate}
                    >
                        <Plus className="size-4" aria-hidden="true" />
                        <span className="md:hidden">{translate("Registrar")}</span>
                        <span className="hidden md:inline">
                            {translate("Registrar movimiento")}
                        </span>
                    </Button>
                )}
            </header>

            {pageError && (
                <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                    {pageError}
                </p>
            )}
            {categoryError && (
                <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                    {categoryError}
                </p>
            )}

            <FinanceSummaryCards summary={summary} locale={locale} />

            <Card className="gap-0 py-0">
                <CardHeader className="border-b py-3 sm:py-4">
                    <CardTitle className="text-base sm:text-lg">
                        <T text="Ingresos y gastos por mes" />
                    </CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto py-4 sm:py-5">
                    <FinanceMonthlyChart summary={summary} locale={locale} />
                </CardContent>
            </Card>

            <FinanceFiltersPanel
                from={from}
                to={to}
                type={type}
                category={category}
                categories={categories}
                onFromChange={setFrom}
                onToChange={setTo}
                onTypeChange={(nextType) => {
                    setType(nextType);
                    setCategory("");
                }}
                onCategoryChange={setCategory}
                onClear={() => {
                    setFrom("");
                    setTo("");
                    setType("");
                    setCategory("");
                }}
            />

            <Card className="gap-0 py-0">
                <CardHeader className="flex flex-col gap-1 border-b py-3 sm:flex-row sm:items-center sm:justify-between sm:py-4">
                    <CardTitle className="text-base sm:text-lg">
                        <T text="Movimientos" />
                    </CardTitle>
                    {!categoryLoading && categories.length > 0 && (
                        <span className="text-[11px] text-muted-foreground sm:text-xs">
                            {transactions.length} <T text="registros" />
                        </span>
                    )}
                </CardHeader>
                <FinanceTransactionsTable
                    transactions={transactions}
                    isLoading={loading}
                    canWrite={canWrite}
                    canDelete={canDelete}
                    currentUserId={user?.id}
                    locale={locale}
                    onEdit={openEdit}
                    onDelete={handleDelete}
                />
            </Card>

            {canWrite && (
                <FinanceTransactionDialog
                    open={isDialogOpen}
                    transaction={editingTransaction}
                    categories={categories}
                    onOpenChange={setIsDialogOpen}
                    onSave={handleSave}
                    onCreateCategory={handleCreateCategory}
                />
            )}
            <span className="sr-only" aria-live="polite">
                {categoryLoading ? translate("Cargando categorías...") : ""}
            </span>
        </main>
    );
}