import { useQuery } from "@powersync/react";
import { useCallback, useMemo } from "react";
import { farmIdOf } from "@/features/auth/farm";
import { useAuth } from "@/features/auth/hooks/useAuth";
import type { AnimalRecord, CorralRecord } from "@/lib/powersync/schema";
import type { Corral, CorralListResponse, CorralStatus } from "../types";

interface UseCorralsResult {
  list: CorralListResponse | null;
  isLoading: boolean;
  error: string | null;
  refresh: () => void;
}

function decorate(
  corral: CorralRecord,
  occupied: { total: number; males: number; females: number },
): Corral {
  const capacity = corral.capacity ?? 0;
  const capacidadDisponible = Math.max(0, capacity - occupied.total);
  const ocupacionPorcentaje =
    capacity > 0 ? Math.round((occupied.total / capacity) * 100) : 0;
  return {
    id: corral.id,
    name: corral.name ?? "",
    size: corral.size ?? 0,
    capacity,
    status: (corral.status as CorralStatus) || "ACTIVE",
    registerDate: corral.registerDate ?? "",
    lastUpdate: corral.lastUpdate ?? "",
    userId: corral.userId ?? undefined,
    animalesActuales: occupied.total,
    males: occupied.males,
    females: occupied.females,
    capacidadDisponible,
    ocupacionPorcentaje,
  };
}

export function useCorrals(): UseCorralsResult {
  const { user } = useAuth();
  const corralsQuery = useQuery<CorralRecord>(
    "SELECT * FROM Corral ORDER BY name",
  );
  const animalsQuery = useQuery<AnimalRecord>(
    "SELECT id, gender, currentCorralId, status FROM Animal",
  );

  const userId = user ? farmIdOf(user) : undefined;
  const list = useMemo<CorralListResponse>(() => {
    const counts = new Map<string, { total: number; males: number; females: number }>();
    for (const animal of animalsQuery.data) {
      if (!animal.currentCorralId || (animal.status ?? "ACTIVE") !== "ACTIVE") continue;
      const current = counts.get(animal.currentCorralId) ?? {
        total: 0,
        males: 0,
        females: 0,
      };
      current.total += 1;
      if (animal.gender === "MALE") current.males += 1;
      if (animal.gender === "FEMALE") current.females += 1;
      counts.set(animal.currentCorralId, current);
    }
    const items = corralsQuery.data
      .filter((row) => (!userId || row.userId === userId) && row.status !== "INACTIVE")
      .map((row) =>
        decorate(row, counts.get(row.id) ?? { total: 0, males: 0, females: 0 }),
      );
    return { items, total: items.length };
  }, [animalsQuery.data, corralsQuery.data, userId]);

  const refresh = useCallback(() => undefined, []);

  return {
    list,
    isLoading: corralsQuery.isFetching && corralsQuery.data.length === 0,
    error: corralsQuery.error ? "No se pudo cargar el listado de corrales" : null,
    refresh,
  };
}
