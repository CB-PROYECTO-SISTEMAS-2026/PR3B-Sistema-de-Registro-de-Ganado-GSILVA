import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { listAnimalsRequest } from "../api";
import type { AnimalListFilters, AnimalListResponse } from "../types";

interface UseAnimalsResult {
  list: AnimalListResponse | null;
  isLoading: boolean;
  error: string | null;
  refresh: () => void;
}

export function useAnimals(filters: AnimalListFilters): UseAnimalsResult {
  const { token } = useAuth();
  const [list, setList] = useState<AnimalListResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!token) return;
    setIsLoading(true);
    setError(null);
    listAnimalsRequest(token, filters)
      .then(setList)
      .catch(() => setError("No se pudo cargar el listado de animales"))
      .finally(() => setIsLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    token,
    filters.search,
    filters.category,
    filters.breed,
    filters.status,
    filters.page,
    filters.limit,
    refreshKey,
  ]);

  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);

  return { list, isLoading, error, refresh };
}
