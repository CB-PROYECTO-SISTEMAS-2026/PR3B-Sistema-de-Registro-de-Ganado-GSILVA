import { useQuery } from "@powersync/react";
import { useCallback, useMemo } from "react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import type { AnimalRecord, CorralRecord } from "@/lib/powersync/schema";
import type { Corral, CorralListResponse } from "../types";

interface UseCorralsResult {
  list: CorralListResponse | null;
  isLoading: boolean;
  error: string | null;
  refresh: () => void;
}

function decorate(
  corral: CorralRecord,
  occupied: number,
): Corral {
  const capacidadMaxima = corral.capacidadMaxima ?? 0;
  const capacidadDisponible = Math.max(0, capacidadMaxima - occupied);
  const ocupacionPorcentaje =
    capacidadMaxima > 0 ? Math.round((occupied / capacidadMaxima) * 100) : 0;
  return {
    id: corral.id,
    nombre: corral.nombre ?? "",
    hectareas: corral.hectareas,
    capacidadMaxima,
    createdAt: corral.createdAt ?? "",
    updatedAt: corral.updatedAt ?? "",
    animalesActuales: occupied,
    capacidadDisponible,
    ocupacionPorcentaje,
  };
}

export function useCorrals(): UseCorralsResult {
  const { user } = useAuth();
  const corralsQuery = useQuery<CorralRecord>(
    "SELECT * FROM Corral ORDER BY nombre",
  );
  const animalsQuery = useQuery<AnimalRecord>("SELECT id, currentCorralId FROM Animal");

  const list = useMemo<CorralListResponse>(() => {
    const counts = new Map<string, number>();
    for (const animal of animalsQuery.data) {
      if (animal.currentCorralId) {
        counts.set(
          animal.currentCorralId,
          (counts.get(animal.currentCorralId) ?? 0) + 1,
        );
      }
    }
    const items = corralsQuery.data
      .filter((row) => !user?.id || row.userId === user.id)
      .map((row) => decorate(row, counts.get(row.id) ?? 0));
    return { items, total: items.length };
  }, [animalsQuery.data, corralsQuery.data, user?.id]);

  const refresh = useCallback(() => undefined, []);

  return {
    list,
    isLoading: corralsQuery.isFetching && corralsQuery.data.length === 0,
    error: corralsQuery.error ? "No se pudo cargar el listado de corrales" : null,
    refresh,
  };
}
