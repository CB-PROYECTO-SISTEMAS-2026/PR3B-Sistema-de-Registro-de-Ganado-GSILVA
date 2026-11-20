import { RotateCcw } from "lucide-react";
import { T } from "@/i18n/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { FinanceCategoryOption, FinanceType } from "../api";

interface FinanceFiltersProps {
    from: string;
    to: string;
    type: FinanceType | "";
    category: string;
    categories: FinanceCategoryOption[];
    onFromChange: (value: string) => void;
    onToChange: (value: string) => void;
    onTypeChange: (value: FinanceType | "") => void;
    onCategoryChange: (value: string) => void;
    onClear: () => void;
}

const controlClass =
    "h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function FinanceFilters({
    from,
    to,
    type,
    category,
    categories,
    onFromChange,
    onToChange,
    onTypeChange,
    onCategoryChange,
    onClear,
}: FinanceFiltersProps) {
    const filteredCategories = categories.filter((item) => !type || item.type === type);

    return (
        <section
            aria-label="Filtros de movimientos"
            className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-card p-3 sm:grid-cols-2 sm:gap-4 sm:p-4 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto] xl:items-end"
        >
            <div className="space-y-1.5">
                <Label htmlFor="finance-from"><T text="Desde" /></Label>
                <input
                    id="finance-from"
                    type="date"
                    value={from}
                    onChange={(event) => onFromChange(event.target.value)}
                    className={controlClass}
                />
            </div>
            <div className="space-y-1.5">
                <Label htmlFor="finance-to"><T text="Hasta" /></Label>
                <input
                    id="finance-to"
                    type="date"
                    value={to}
                    onChange={(event) => onToChange(event.target.value)}
                    className={controlClass}
                />
            </div>
            <div className="space-y-1.5">
                <Label htmlFor="finance-type"><T text="Tipo" /></Label>
                <select
                    id="finance-type"
                    value={type}
                    onChange={(event) => onTypeChange(event.target.value as FinanceType | "")}
                    className={controlClass}
                >
                    <option value=""><T text="Todos los tipos" /></option>
                    <option value="INGRESO"><T text="Ingreso" /></option>
                    <option value="GASTO"><T text="Gasto" /></option>
                </select>
            </div>
            <div className="space-y-1.5">
                <Label htmlFor="finance-category"><T text="Categoría" /></Label>
                <select
                    id="finance-category"
                    value={category}
                    onChange={(event) => onCategoryChange(event.target.value)}
                    className={controlClass}
                >
                    <option value=""><T text="Todas las categorías" /></option>
                    {filteredCategories.map((item) => (
                        <option key={`${item.type}:${item.name}`} value={item.name}>
                            {item.name}
                        </option>
                    ))}
                </select>
            </div>
            <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClear}
                className="h-9 w-full gap-2 xl:w-auto"
            >
                <RotateCcw className="size-4" aria-hidden="true" />
                <T text="Limpiar" />
            </Button>
        </section>
    );
}