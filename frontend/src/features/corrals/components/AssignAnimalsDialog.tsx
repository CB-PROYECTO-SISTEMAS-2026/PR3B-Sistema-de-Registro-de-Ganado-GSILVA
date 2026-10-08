"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Search, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogPopup, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/features/auth/hooks/useAuth";
import type { Animal } from "@/features/herd/types";
import { ApiError } from "@/lib/api/client";
import { assignAnimalsRequest, listUnassignedAnimalsRequest } from "../api";
import type { Corral } from "../types";

interface AssignAnimalsDialogProps {
  open: boolean;
  corrals: Corral[];
  onOpenChange: (open: boolean) => void;
  onAssigned: (count: number) => void | Promise<void>;
}

export function AssignAnimalsDialog({ open, corrals, onOpenChange, onAssigned }: AssignAnimalsDialogProps) {
  const { token } = useAuth();
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [selectedCorralId, setSelectedCorralId] = useState("");
  const [selectedAnimalIds, setSelectedAnimalIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !token) return;
    let cancelled = false;
    async function loadAnimals() {
      setIsLoading(true);
      setError(null);
      try {
        const all: Animal[] = [];
        let page = 1;
        let total = 0;
        do {
          const response = await listUnassignedAnimalsRequest(token!, page, 100);
          all.push(...response.items);
          total = response.total;
          page += 1;
        } while (all.length < total);
        if (!cancelled) setAnimals(all);
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "No se pudieron cargar los animales sin corral.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void loadAnimals();
    return () => { cancelled = true; };
  }, [open, token]);

  const visibleAnimals = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return animals;
    return animals.filter((animal) => `${animal.tag} ${animal.name ?? ""}`.toLocaleLowerCase().includes(query));
  }, [animals, search]);
  const selectedCorral = corrals.find((corral) => corral.id === selectedCorralId);
  const availableCapacity = selectedCorral?.capacidadDisponible ?? 0;
  const exceedsCapacity = selectedAnimalIds.length > availableCapacity;

  function resetAndClose(nextOpen: boolean) {
    if (!nextOpen) {
      setSelectedCorralId("");
      setSelectedAnimalIds([]);
      setSearch("");
      setError(null);
    }
    onOpenChange(nextOpen);
  }

  function toggleAnimal(id: string) {
    setSelectedAnimalIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function toggleVisibleAnimals() {
    const visibleIds = visibleAnimals.map((animal) => animal.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedAnimalIds.includes(id));
    setSelectedAnimalIds((current) => allSelected ? current.filter((id) => !visibleIds.includes(id)) : [...new Set([...current, ...visibleIds])]);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !selectedCorralId || selectedAnimalIds.length === 0) {
      setError("Selecciona un corral y al menos un animal.");
      return;
    }
    if (exceedsCapacity) {
      setError(`El corral solo tiene espacio para ${availableCapacity} animales más.`);
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const result = await assignAnimalsRequest(token, selectedCorralId, selectedAnimalIds);
      await onAssigned(result.assigned);
      resetAndClose(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudieron asignar los animales.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={resetAndClose}>
      <DialogPopup className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <div className="flex items-center gap-3 pr-8"><span className="rounded-md bg-primary/10 p-2 text-primary"><UserPlus className="h-5 w-5" /></span><div><DialogTitle>Asignar animales a un corral</DialogTitle><DialogDescription>Solo aparecen animales activos que aún no tienen corral.</DialogDescription></div></div>
        {error && <p role="alert" className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        <form onSubmit={submit} className="mt-5 space-y-4">
          <label className="block text-sm font-medium">Corral de destino<select required value={selectedCorralId} onChange={(event) => setSelectedCorralId(event.target.value)} className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 font-normal"><option value="">Selecciona un corral</option>{corrals.map((corral) => <option key={corral.id} value={corral.id}>{corral.nombre} · {corral.capacidadDisponible} espacios disponibles</option>)}</select></label>
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">Animales sin corral <span className="font-normal text-muted-foreground">({selectedAnimalIds.length} seleccionados de {animals.length})</span></p>{selectedCorral && <p className={`text-xs ${exceedsCapacity ? "text-destructive" : "text-muted-foreground"}`}>{availableCapacity} espacios disponibles</p>}</div>
          <div className="flex gap-2"><div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><input value={search} onChange={(event) => setSearch(event.target.value)} className="h-10 w-full rounded-md border bg-background pl-9 pr-3 text-sm" placeholder="Buscar por nombre o caravana..." aria-label="Buscar animales sin corral" /></div><Button type="button" variant="outline" onClick={() => toggleVisibleAnimals()}>Seleccionar visibles</Button></div>
          <div className="max-h-64 overflow-y-auto rounded-md border">{isLoading ? <p className="p-6 text-center text-sm text-muted-foreground">Cargando animales...</p> : visibleAnimals.length === 0 ? <p className="p-6 text-center text-sm text-muted-foreground">{animals.length ? "No hay coincidencias." : "No hay animales activos sin corral."}</p> : visibleAnimals.map((animal) => <label key={animal.id} className="flex min-h-14 items-center gap-3 border-b px-3 py-2 last:border-b-0 hover:bg-muted/30"><input type="checkbox" checked={selectedAnimalIds.includes(animal.id)} onChange={() => toggleAnimal(animal.id)} className="h-4 w-4 accent-primary" /><span className="min-w-0 flex-1"><span className="block text-sm font-medium">{animal.tag}</span>{animal.name && <span className="block truncate text-xs text-muted-foreground">{animal.name}</span>}</span>{selectedAnimalIds.includes(animal.id) && <Check className="h-4 w-4 text-primary" />}</label>)}</div>
          <div className="flex justify-end gap-2 border-t pt-4"><Button type="button" variant="outline" onClick={() => resetAndClose(false)}>Cancelar</Button><Button type="submit" disabled={isLoading || isSubmitting || !selectedCorralId || selectedAnimalIds.length === 0 || exceedsCapacity}>{isSubmitting ? "Asignando..." : `Asignar ${selectedAnimalIds.length || ""} animales`}</Button></div>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
