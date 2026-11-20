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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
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
                    <Card key={key} className="gap-3 py-3 sm:py-4">
                        <CardContent className="flex min-h-20 items-start justify-between gap-3 sm:min-h-24 sm:gap-4">
                            <div className="min-w-0 flex-1">
                                <p className="text-xs font-medium text-muted-foreground sm:text-sm">
                                    <T text={label} />
                                </p>
                                {summary?.byCurrency && summary.byCurrency.length > 1 ? (
                                    <div className="mt-2 space-y-1.5 sm:mt-3">
                                        {summary.byCurrency.map((entry) => (
                                            <p
                                                key={entry.currency}
                                                className={`truncate text-sm font-semibold tabular-nums sm:text-base ${isBalance ? (entry.balance >= 0 ? "text-primary" : "text-destructive") : "text-foreground"}`}
                                            >
                                                {formatMoney(entry[currencyValue], entry.currency, locale)}
                                            </p>
                                        ))}
                                    </div>
                                ) : (
                                    <p
                                        className={`mt-2 truncate text-xl font-semibold tabular-nums sm:mt-3 sm:text-2xl ${isBalance && (total ?? 0) >= 0 ? "text-primary" : isBalance ? "text-destructive" : "text-foreground"}`}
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
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground sm:size-10">
                                <Icon className="size-4 sm:size-5" aria-hidden="true" />
                            </span>
                        </CardContent>
                    </Card>
                );
            })}
        </div>
    );
}