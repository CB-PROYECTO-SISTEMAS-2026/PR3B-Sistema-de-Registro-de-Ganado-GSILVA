import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { getAnimalRequest } from "../api";
import type { Animal } from "../types";

interface UseAnimalResult {
  animal: Animal | null;
  isLoading: boolean;
  notFound: boolean;
}

export function useAnimal(id: string): UseAnimalResult {
  const { token } = useAuth();
  const [animal, setAnimal] = useState<Animal | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!token) return;
    setIsLoading(true);
    setNotFound(false);
    getAnimalRequest(token, id)
      .then(setAnimal)
      .catch(() => setNotFound(true))
      .finally(() => setIsLoading(false));
  }, [token, id]);

  return { animal, isLoading, notFound };
}
