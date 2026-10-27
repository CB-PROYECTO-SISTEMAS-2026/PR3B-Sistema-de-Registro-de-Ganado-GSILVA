import { useQuery } from "@powersync/react";
import { useMemo } from "react";
import { farmIdOf } from "@/features/auth/farm";
import { useAuth } from "@/features/auth/hooks/useAuth";
import type { AnimalRecord } from "@/lib/powersync/schema";
import { toAnimal } from "../map-animal";
import type {
  Animal,
  AnimalListFilters,
  AnimalListResponse,
  AnimalSummary,
} from "../types";

interface UseAnimalsResult {
  list: AnimalListResponse | null;
  summary: AnimalSummary;
  isLoading: boolean;
  error: string | null;
  refresh: () => void;
}

function summarize(animals: Animal[]): AnimalSummary {
  const active = animals.filter((animal) => animal.status === "ACTIVE");
  return {
    active: active.length,
    female: active.filter((animal) => animal.gender === "FEMALE").length,
    male: active.filter((animal) => animal.gender === "MALE").length,
    sold: animals.filter((animal) => animal.status === "SOLD").length,
    dead: animals.filter((animal) => animal.status === "DEAD").length,
  };
}

export function useAnimals(filters: AnimalListFilters): UseAnimalsResult {
  const { user } = useAuth();
  const { data, isFetching, error } = useQuery<AnimalRecord>(
    "SELECT * FROM Animal ORDER BY registerDate DESC",
  );

  const farmId = user ? farmIdOf(user) : null;
  const animals = useMemo(
    () =>
      data
        .filter((row) => !farmId || row.userId === farmId)
        .map(toAnimal),
    [data, farmId],
  );
  const summary = useMemo(() => summarize(animals), [animals]);

  const list = useMemo<AnimalListResponse>(() => {
    const search = filters.search?.trim().toLowerCase();
    const filtered = animals.filter((animal) => {
      if (filters.category && animal.category !== filters.category) return false;
      if (filters.breed && animal.breed !== filters.breed) return false;
      if (filters.status && animal.status !== filters.status) return false;
      if (search) {
        const haystack = `${animal.name ?? ""} ${animal.tag}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });

    const page = filters.page ?? 1;
    const limit = filters.limit ?? 10;
    const start = (page - 1) * limit;

    return {
      items: filtered.slice(start, start + limit),
      total: filtered.length,
      page,
      limit,
    };
  }, [
    animals,
    filters.search,
    filters.category,
    filters.breed,
    filters.status,
    filters.page,
    filters.limit,
  ]);

  return {
    list,
    summary,
    isLoading: isFetching && data.length === 0,
    error: error ? "No se pudo leer el listado local de animales" : null,
    refresh: () => undefined,
  };
}
