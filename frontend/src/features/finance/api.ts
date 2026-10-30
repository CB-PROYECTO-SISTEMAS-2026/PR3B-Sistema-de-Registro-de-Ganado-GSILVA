import { apiFetch } from "@/lib/api/client";

export type FinanceType = "INGRESO" | "GASTO";

export interface FinanceTransaction {
    id: string;
    ownerId: string;
    registeredById: string;
    type: FinanceType;
    category: string;
    amount: string | number;
    currency: string;
    date: string;
    description: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface FinanceCategory {
    id: string;
    ownerId: string;
    type: FinanceType;
    name: string;
}

export interface FinanceCategoryOption {
    type: FinanceType;
    name: string;
}

export interface FinanceCategoriesResponse {
    predefined: FinanceCategoryOption[];
    own: FinanceCategory[];
}

export interface FinanceCurrencyTotals {
    currency: string;
    totalIncome: number;
    totalExpenses: number;
    balance: number;
}

export interface FinanceSummary {
    currency: string | null;
    totalIncome: number | null;
    totalExpenses: number | null;
    balance: number | null;
    byCurrency: FinanceCurrencyTotals[];
    categoryBreakdown: {
        type: FinanceType;
        category: string;
        currency: string;
        amount: number;
    }[];
    monthlySeries: {
        month: string;
        currency: string;
        income: number;
        expenses: number;
    }[];
}

export interface FinanceFilters {
    from?: string;
    to?: string;
    type?: FinanceType;
    category?: string;
}

export interface FinanceTransactionPayload {
    type: FinanceType;
    category: string;
    amount: number;
    currency: string;
    date: string;
    description?: string;
}

export function listTransactions(token: string, filters: FinanceFilters = {}) {
    const params = new URLSearchParams();
    if (filters.from) params.set("from", filters.from);
    if (filters.to) params.set("to", filters.to);
    if (filters.type) params.set("type", filters.type);
    if (filters.category) params.set("category", filters.category);
    const query = params.toString();
    return apiFetch<FinanceTransaction[]>(
        `/finanzas/movimientos${query ? `?${query}` : ""}`,
        { token },
    );
}

export function getFinanceSummary(token: string, filters: Pick<FinanceFilters, "from" | "to"> = {}) {
    const params = new URLSearchParams();
    if (filters.from) params.set("from", filters.from);
    if (filters.to) params.set("to", filters.to);
    const query = params.toString();
    return apiFetch<FinanceSummary>(`/finanzas/resumen${query ? `?${query}` : ""}`, {
        token,
    });
}

export function getFinanceCategories(token: string) {
    return apiFetch<FinanceCategoriesResponse>("/finanzas/categorias", { token });
}

export function createFinanceCategory(
    token: string,
    payload: Pick<FinanceCategoryOption, "type" | "name">,
) {
    return apiFetch<FinanceCategory>("/finanzas/categorias", {
        method: "POST",
        token,
        body: payload,
    });
}

export function createTransaction(
    token: string,
    payload: FinanceTransactionPayload,
) {
    return apiFetch<FinanceTransaction>("/finanzas/movimientos", {
        method: "POST",
        token,
        body: payload,
    });
}

export function updateTransaction(
    token: string,
    id: string,
    payload: Partial<FinanceTransactionPayload>,
) {
    return apiFetch<FinanceTransaction>(`/finanzas/movimientos/${id}`, {
        method: "PATCH",
        token,
        body: payload,
    });
}

export function deleteTransaction(token: string, id: string) {
    return apiFetch<{ message: string }>(`/finanzas/movimientos/${id}`, {
        method: "DELETE",
        token,
    });
}