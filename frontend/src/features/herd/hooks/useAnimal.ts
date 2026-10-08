import { useQuery } from "@powersync/react";
import { useMemo } from "react";
import type { AnimalRecord } from "@/lib/powersync/schema";
import { toAnimal } from "../map-animal";
import type { Animal } from "../types";

interface UseAnimalResult {
  animal: Animal | null;
  isLoading: boolean;
  notFound: boolean;
}

export function useAnimal(id: string): UseAnimalResult {
  const { data, isFetching } = useQuery<AnimalRecord>(
    "SELECT * FROM Animal WHERE id = ?",
    [id],
  );

  const animal = useMemo(
    () => (data[0] ? toAnimal(data[0]) : null),
    [data],
  );

  return {
    animal,
    isLoading: isFetching && data.length === 0,
    notFound: !isFetching && data.length === 0,
  };
}
