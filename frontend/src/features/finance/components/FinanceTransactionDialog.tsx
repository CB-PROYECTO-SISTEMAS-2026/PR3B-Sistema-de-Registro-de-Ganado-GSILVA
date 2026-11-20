"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { T, useT } from "@/i18n/LanguageProvider";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type {
    FinanceCategoryOption,
    FinanceTransaction,
    FinanceTransactionPayload,
    FinanceType,
} from "../api";

interface FinanceTransactionDialogProps {
    open: boolean;
    transaction: FinanceTransaction | null;
    categories: FinanceCategoryOption[];
    onOpenChange: (open: boolean) => void;
    onSave: (payload: FinanceTransactionPayload) => Promise<void>;
    onCreateCategory: (type: FinanceType, name: string) => Promise<void>;
}

interface FormErrors {
    type?: string;
    category?: string;
    amount?: string;
    currency?: string;
    date?: string;
    description?: string;
    submit?: string;
}

function todayString() {
    const today = new Date();
    const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60_000);
    return localDate.toISOString().slice(0, 10);
}

function inputDate(value?: string | null) {
    if (!value) return todayString();
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? todayString() : date.toISOString().slice(0, 10);
}

function amountMessage(value: string) {
    const normalized = value.trim();
    if (!normalized) return "Ingresa un monto.";
    if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
        return "Usa un número mayor que 0 con máximo 2 decimales.";
    }
    if (!Number.isFinite(Number(normalized)) || Number(normalized) <= 0) {
        return "El monto debe ser mayor que cero.";
    }
    return undefined;
}

export function FinanceTransactionDialog({
    open,
    transaction,
    categories,
    onOpenChange,
    onSave,
    onCreateCategory,
}: FinanceTransactionDialogProps) {
    const translate = useT();
    const [type, setType] = useState<FinanceType>("INGRESO");
    const [category, setCategory] = useState("");
    const [amount, setAmount] = useState("");
    const [currency, setCurrency] = useState("USD");
    const [date, setDate] = useState(todayString());
    const [description, setDescription] = useState("");
    const [errors, setErrors] = useState<FormErrors>({});
    const [saving, setSaving] = useState(false);
    const [creatingCategory, setCreatingCategory] = useState(false);
    const [newCategory, setNewCategory] = useState("");
    const [categorySaving, setCategorySaving] = useState(false);
    const [categoryError, setCategoryError] = useState<string | null>(null);

    useEffect(() => {
        if (!open) return;
        setType(transaction?.type ?? "INGRESO");
        setCategory(transaction?.category ?? "");
        setAmount(transaction ? String(transaction.amount) : "");
        setCurrency(transaction?.currency ?? "USD");
        setDate(inputDate(transaction?.date));
        setDescription(transaction?.description ?? "");
        setErrors({});
        setCreatingCategory(false);
        setNewCategory("");
        setCategoryError(null);
    }, [open, transaction]);

    const availableCategories = useMemo(
        () => categories.filter((item) => item.type === type),
        [categories, type],
    );

    function validate(): FormErrors {
        const next: FormErrors = {};
        if (!category) next.category = "Selecciona una categoría.";
        const amountError = amountMessage(amount);
        if (amountError) next.amount = amountError;
        if (!/^[A-Za-z]{3}$/.test(currency.trim())) {
            next.currency = "Ingresa un código de moneda de 3 letras, por ejemplo USD.";
        }
        if (!date) {
            next.date = "Selecciona una fecha.";
        } else if (date > todayString()) {
            next.date = "La fecha no puede ser futura.";
        } else {
            const oldest = new Date();
            oldest.setFullYear(oldest.getFullYear() - 10);
            const earliestDate = new Date(
                oldest.getTime() - oldest.getTimezoneOffset() * 60_000,
            ).toISOString().slice(0, 10);
            if (date < earliestDate) next.date = "La fecha no puede tener más de 10 años.";
        }
        if (description.trim().length > 500) {
            next.description = "La descripción no puede superar 500 caracteres.";
        }
        return next;
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const nextErrors = validate();
        setErrors(nextErrors);
        if (Object.keys(nextErrors).length > 0) return;

        setSaving(true);
        try {
            await onSave({
                type,
                category,
                amount: Number(amount),
                currency: currency.trim().toUpperCase(),
                date,
                description: description.trim() || undefined,
            });
            onOpenChange(false);
        } catch (error) {
            setErrors({
                submit: error instanceof Error ? error.message : "No se pudo guardar el movimiento.",
            });
        } finally {
            setSaving(false);
        }
    }

    async function handleCreateCategory() {
        const name = newCategory.trim();
        if (!name) {
            setCategoryError("El nombre de la categoría es obligatorio.");
            return;
        }
        if (!/^[\p{L}\p{N} ]+$/u.test(name)) {
            setCategoryError("Usa solo letras, números y espacios.");
            return;
        }
        if (name.length > 100) {
            setCategoryError("La categoría no puede superar 100 caracteres.");
            return;
        }

        setCategorySaving(true);
        setCategoryError(null);
        try {
            await onCreateCategory(type, name);
            setCategory(name);
            setNewCategory("");
            setCreatingCategory(false);
        } catch (error) {
            setCategoryError(
                error instanceof Error ? error.message : "No se pudo crear la categoría.",
            );
        } finally {
            setCategorySaving(false);
        }
    }

    function handleOpenChange(nextOpen: boolean) {
        if (!saving && !categorySaving) onOpenChange(nextOpen);
    }

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="max-h-[85vh] overflow-y-auto border-border bg-card">
                <DialogHeader className="pr-8">
                    <DialogTitle>
                        {transaction ? <T text="Editar movimiento" /> : <T text="Registrar movimiento" />}
                    </DialogTitle>
                    <DialogDescription>
                        <T text="Registra un ingreso o gasto de la granja." />
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                    <div className="space-y-1.5">
                        <Label htmlFor="finance-form-type"><T text="Tipo" /></Label>
                        <Select
                            value={type}
                            onValueChange={(value) => {
                                const nextType = value as FinanceType;
                                setType(nextType);
                                setCategory("");
                                setErrors((current) => ({ ...current, category: undefined }));
                            }}
                            disabled={saving || categorySaving}
                        >
                            <SelectTrigger id="finance-form-type" className="w-full bg-background">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="INGRESO"><T text="Ingreso" /></SelectItem>
                                <SelectItem value="GASTO"><T text="Gasto" /></SelectItem>
                            </SelectContent>
                        </Select>
                        {errors.type && <p className="text-xs text-destructive">{errors.type}</p>}
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="finance-form-category"><T text="Categoría" /></Label>
                        <div className="flex gap-2">
                            <Select
                                value={category || null}
                                onValueChange={(value) => {
                                    setCategory(value ?? "");
                                    setErrors((current) => ({ ...current, category: undefined }));
                                }}
                                disabled={saving || categorySaving || creatingCategory}
                            >
                                <SelectTrigger id="finance-form-category" className="w-full bg-background">
                                    <SelectValue placeholder={translate("Selecciona una categoría")} />
                                </SelectTrigger>
                                <SelectContent>
                                    {availableCategories.map((item) => (
                                        <SelectItem key={`${item.type}:${item.name}`} value={item.name}>
                                            {item.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                title={translate("Crear categoría")}
                                aria-label={translate("Crear categoría")}
                                disabled={saving || categorySaving}
                                onClick={() => {
                                    setCreatingCategory((current) => !current);
                                    setCategoryError(null);
                                }}
                            >
                                <Plus aria-hidden="true" />
                            </Button>
                        </div>
                        {creatingCategory && (
                            <div className="flex gap-2 pt-1">
                                <Input
                                    value={newCategory}
                                    onChange={(event) => {
                                        setNewCategory(event.target.value);
                                        setCategoryError(null);
                                    }}
                                    maxLength={100}
                                    placeholder={translate("Nombre de categoría")}
                                    disabled={categorySaving}
                                    aria-label={translate("Nombre de categoría")}
                                />
                                <Button
                                    type="button"
                                    variant="secondary"
                                    disabled={categorySaving}
                                    onClick={() => void handleCreateCategory()}
                                >
                                    {categorySaving ? translate("Guardando...") : translate("Crear")}
                                </Button>
                            </div>
                        )}
                        {(errors.category || categoryError) && (
                            <p role="alert" className="text-xs text-destructive">
                                {errors.category || categoryError}
                            </p>
                        )}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="finance-form-amount"><T text="Monto" /></Label>
                            <Input
                                id="finance-form-amount"
                                type="number"
                                inputMode="decimal"
                                min="0.01"
                                step="0.01"
                                max="999999999999.99"
                                value={amount}
                                onChange={(event) => {
                                    setAmount(event.target.value);
                                    setErrors((current) => ({ ...current, amount: undefined }));
                                }}
                                aria-invalid={Boolean(errors.amount)}
                                disabled={saving}
                                required
                            />
                            {errors.amount && <p className="text-xs text-destructive">{errors.amount}</p>}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="finance-form-currency"><T text="Moneda" /></Label>
                            <Input
                                id="finance-form-currency"
                                value={currency}
                                onChange={(event) => {
                                    setCurrency(event.target.value.toUpperCase().slice(0, 3));
                                    setErrors((current) => ({ ...current, currency: undefined }));
                                }}
                                maxLength={3}
                                placeholder="USD"
                                aria-invalid={Boolean(errors.currency)}
                                disabled={saving}
                                required
                            />
                            {errors.currency && <p className="text-xs text-destructive">{errors.currency}</p>}
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="finance-form-date"><T text="Fecha" /></Label>
                        <Input
                            id="finance-form-date"
                            type="date"
                            value={date}
                            max={todayString()}
                            onChange={(event) => {
                                setDate(event.target.value);
                                setErrors((current) => ({ ...current, date: undefined }));
                            }}
                            aria-invalid={Boolean(errors.date)}
                            disabled={saving}
                            required
                        />
                        {errors.date && <p className="text-xs text-destructive">{errors.date}</p>}
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="finance-form-description">
                            <T text="Descripción (opcional)" />
                        </Label>
                        <Textarea
                            id="finance-form-description"
                            value={description}
                            onChange={(event) => {
                                setDescription(event.target.value);
                                setErrors((current) => ({ ...current, description: undefined }));
                            }}
                            maxLength={500}
                            rows={3}
                            placeholder={translate("Añade un detalle del movimiento")}
                            disabled={saving}
                            aria-invalid={Boolean(errors.description)}
                        />
                        {errors.description && (
                            <p className="text-xs text-destructive">{errors.description}</p>
                        )}
                    </div>

                    {errors.submit && (
                        <p role="alert" className="text-sm text-destructive">{errors.submit}</p>
                    )}

                    <DialogFooter className="flex-col gap-2 sm:flex-row">
                        <Button
                            type="button"
                            variant="outline"
                            className="w-full sm:w-auto"
                            disabled={saving || categorySaving}
                            onClick={() => handleOpenChange(false)}
                        >
                            <T text="Cancelar" />
                        </Button>
                        <Button
                            type="submit"
                            className="w-full sm:w-auto"
                            disabled={saving || categorySaving}
                        >
                            {saving ? translate("Guardando...") : translate("Guardar")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}