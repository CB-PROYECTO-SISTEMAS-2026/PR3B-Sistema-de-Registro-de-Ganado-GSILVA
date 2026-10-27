"use client";

import { useEffect, useState } from "react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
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
import {
    CreateNoveltyRequest,
    Novelty,
    NoveltyType,
    UpdateNoveltyRequest,
} from "../api";

interface NoveltyDialogProps {
    open: boolean;
    novelty?: Novelty;
    onOpenChange: (open: boolean) => void;
    onSubmit: (data: CreateNoveltyRequest | UpdateNoveltyRequest) => Promise<void>;
    isLoading?: boolean;
}

const NOVELTY_TYPES: { value: NoveltyType; label: string }[] = [
    { value: "PATRULLAJE", label: "Patrullaje" },
    { value: "INTRUSION", label: "Intrusión" },
    { value: "INCIDENTE", label: "Incidente" },
    { value: "MANTENIMIENTO", label: "Mantenimiento" },
    { value: "OTRO", label: "Otro" },
];

export function NoveltyDialog({
    open,
    novelty,
    onOpenChange,
    onSubmit,
    isLoading = false,
}: NoveltyDialogProps) {
    const [title, setTitle] = useState(novelty?.title || "");
    const [description, setDescription] = useState(novelty?.description || "");
    const [type, setType] = useState<NoveltyType>(novelty?.type || "PATRULLAJE");
    const [location, setLocation] = useState(novelty?.location || "");
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (open) {
            setTitle(novelty?.title || "");
            setDescription(novelty?.description || "");
            setType(novelty?.type || "PATRULLAJE");
            setLocation(novelty?.location || "");
        }
    }, [open, novelty]);

    const handleOpenChange = (newOpen: boolean) => {
        if (!submitting) {
            onOpenChange(newOpen);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            await onSubmit({
                title,
                description: description || undefined,
                type,
                location: location || undefined,
            });
            setTitle("");
            setDescription("");
            setType("PATRULLAJE");
            setLocation("");
            onOpenChange(false);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="max-w-lg border-border bg-card p-6 md:p-7">
                <DialogHeader className="space-y-1">
                    <DialogTitle>
                        {novelty ? "Editar novedad" : "Crear novedad"}
                    </DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-5 pt-2">
                    <div className="space-y-2">
                        <Label htmlFor="title" className="text-sm text-muted-foreground">Título</Label>
                        <Input
                            id="title"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="Ej: Intrusos detectados en la entrada"
                            required
                            maxLength={200}
                            disabled={submitting || isLoading}
                            className="border-border bg-background text-foreground"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="type" className="text-sm text-muted-foreground">Tipo</Label>
                        <Select value={type} onValueChange={(v) => setType(v as NoveltyType)}>
                            <SelectTrigger id="type" className="border-border bg-background text-foreground">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {NOVELTY_TYPES.map((t) => (
                                    <SelectItem key={t.value} value={t.value}>
                                        {t.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="location" className="text-sm text-muted-foreground">Ubicación (opcional)</Label>
                        <Input
                            id="location"
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            placeholder="Ej: Corral norte, Entrada principal"
                            maxLength={200}
                            disabled={submitting || isLoading}
                            className="border-border bg-background text-foreground"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="description" className="text-sm text-muted-foreground">Descripción (opcional)</Label>
                        <Textarea
                            id="description"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Detalles adicionales sobre la novedad"
                            maxLength={1000}
                            rows={4}
                            disabled={submitting || isLoading}
                            className="border-border bg-background text-foreground"
                        />
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => handleOpenChange(false)}
                            disabled={submitting || isLoading}
                        >
                            Cancelar
                        </Button>
                        <Button type="submit" disabled={submitting || isLoading}>
                            {submitting || isLoading ? "Guardando..." : "Guardar"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
