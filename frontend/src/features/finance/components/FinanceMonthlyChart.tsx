import { T } from "@/i18n/LanguageProvider";
import type { FinanceSummary } from "../api";
import { formatMoney } from "../format";

interface FinanceMonthlyChartProps {
    summary: FinanceSummary | null;
    locale: string;
}

export function FinanceMonthlyChart({ summary, locale }: FinanceMonthlyChartProps) {
    const currencies = [...new Set(summary?.monthlySeries.map((item) => item.currency) ?? [])];

    if (!summary?.monthlySeries.length) {
        return (
            <p className="py-10 text-center text-sm text-muted-foreground">
                <T text="No hay movimientos en este período." />
            </p>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-2">
                    <span className="size-2.5 rounded-sm bg-primary" />
                    <T text="Ingresos" />
                </span>
                <span className="flex items-center gap-2">
                    <span className="size-2.5 rounded-sm bg-destructive" />
                    <T text="Gastos" />
                </span>
            </div>
            {currencies.map((currency) => {
                const points = (summary.monthlySeries ?? [])
                    .filter((point) => point.currency === currency)
                    .slice(-12);
                const max = Math.max(
                    1,
                    ...points.flatMap((point) => [point.income, point.expenses]),
                );
                return (
                    <section key={currency} aria-label={`Ingresos y gastos en ${currency}`}>
                        {currencies.length > 1 && (
                            <h3 className="mb-3 text-xs font-semibold text-muted-foreground">{currency}</h3>
                        )}
                        <div className="grid grid-cols-[repeat(auto-fit,minmax(3.2rem,1fr))] gap-2 border-b border-border pb-2">
                            {points.map((point) => {
                                const month = new Intl.DateTimeFormat(locale, {
                                    month: "short",
                                    timeZone: "UTC",
                                }).format(new Date(`${point.month}-01T00:00:00Z`));
                                const incomeHeight = Math.max(2, (point.income / max) * 112);
                                const expenseHeight = Math.max(2, (point.expenses / max) * 112);
                                return (
                                    <div key={`${point.month}:${currency}`} className="min-w-0 text-center">
                                        <div className="flex h-32 items-end justify-center gap-1">
                                            <span
                                                title={`${month} · ${formatMoney(point.income, currency, locale)}`}
                                                className="w-3 max-w-[35%] rounded-t-sm bg-primary transition-[height]"
                                                style={{ height: `${incomeHeight}px` }}
                                            />
                                            <span
                                                title={`${month} · ${formatMoney(point.expenses, currency, locale)}`}
                                                className="w-3 max-w-[35%] rounded-t-sm bg-destructive transition-[height]"
                                                style={{ height: `${expenseHeight}px` }}
                                            />
                                        </div>
                                        <span className="mt-2 block truncate text-[11px] text-muted-foreground">
                                            {month}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                );
            })}
        </div>
    );
}