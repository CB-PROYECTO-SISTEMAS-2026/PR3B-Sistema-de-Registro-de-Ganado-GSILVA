import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { animalSummaryRequest } from "../api";
import type { AnimalSummary } from "../types";

export function useAnimalSummary(refreshKey: number = 0) {
  const { token } = useAuth();
  const [summary, setSummary] = useState<AnimalSummary | null>(null);

  useEffect(() => {
    if (!token) return;
    animalSummaryRequest(token)
      .then(setSummary)
      .catch(() => setSummary(null));
  }, [token, refreshKey]);

  return summary;
}
