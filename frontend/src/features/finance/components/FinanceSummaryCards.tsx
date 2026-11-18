import { ArrowDownLeft, ArrowUpRight, Scale } from "lucide-react";
import { T } from "@/i18n/LanguageProvider";
import { Card, CardContent } from "@/components/ui/card";
import type { FinanceSummary } from "../api";
import { formatMoney } from "../format";

interface FinanceSummaryCardsProps {
    summary: FinanceSummary | null;
    locale: string;
}

const cards = [
    {
        key: "income",
        label: "Ingresos",
        icon: ArrowDownLeft,
        value: (summary: FinanceSummary) => summary.totalIncome,
        currencyValue: "totalIncome" as const,
    },
    {
        key: "expenses",
        label: "Gastos",
        icon: ArrowUpRight,
        value: (summary: FinanceSummary) => summary.totalExpenses,
        currencyValue: "totalExpenses" as const,
    },
    {
        key: "balance",
        label: "Balance",
        icon: Scale,
        value: (summary: FinanceSummary) => summary.balance,
        currencyValue: "balance" as const,
    },
];

export function FinanceSummaryCards({ summary, locale }: FinanceSummaryCardsProps) {
    return (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {cards.map(({ key, label, icon: Icon, value, currencyValue }) => {
                const total = value(summary ?? {
                    currency: null,
                    totalIncome: 0,
                    totalExpenses: 0,
                    balance: 0,
                    byCurrency: [],
                    categoryBreakdown: [],
                    monthlySeries: [],
                });
                const isBalance = key === "balance";
                return (
                    <Card key={key} className="gap-3 py-4">
                        <CardContent className="flex min-h-24 items-start justify-between gap-4">
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-muted-foreground">
                                    <T text={label} />
                                </p>
                                {summary?.byCurrency && summary.byCurrency.length > 1 ? (
                                    <div className="mt-3 space-y-1.5">
                                        {summary.byCurrency.map((entry) => (
                                            <p
                                                key={entry.currency}
                                                className={`truncate text-base font-semibold tabular-nums ${isBalance ? (entry.balance >= 0 ? "text-primary" : "text-destructive") : "text-foreground"}`}
                                            >
                                                {formatMoney(entry[currencyValue], entry.currency, locale)}
                                            </p>
                                        ))}
                                    </div>
                                ) : (
                                    <p
                                        className={`mt-3 truncate text-2xl font-semibold tabular-nums ${isBalance && (total ?? 0) >= 0 ? "text-primary" : isBalance ? "text-destructive" : "text-foreground"}`}
                                    >
                                        {summary?.currency
                                            ? formatMoney(total ?? 0, summary.currency, locale)
                                            : summary
                                                ? new Intl.NumberFormat(locale, {
                                                    minimumFractionDigits: 2,
                                                    maximumFractionDigits: 2,
                                                }).format(total ?? 0)
                                                : "—"}
                                    </p>
                                )}
                            </div>
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                                <Icon className="size-5" aria-hidden="true" />
                            </span>
                        </CardContent>
                    </Card>
                );
            })}
        </div>
    );
}