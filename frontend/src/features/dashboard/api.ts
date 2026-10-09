import { apiFetch } from "@/lib/api/client";

export interface DashboardSummary {
  metrics: {
    totalAnimals: number;
    pendingActivities: number;
    pregnancyRate: number;
  };
  corrals: Array<{ id: string; name: string; size: number; capacity: number; _count: { Animal: number } }>;
  tasks: {
    mine: Array<{ id: string; title: string; priority: string; category: string; expirationDate: string | null }>;
    created: Array<{ id: string; title: string; priority: string; category: string; expirationDate: string | null; responsibleId: string | null }>;
    all: Array<{ id: string; title: string; priority: string; category: string; status: string; expirationDate: string | null; User_Activity_responsibleIdToUser?: { firstName: string; lastName: string } | null }>;
  };
}

export function getDashboardSummary(token: string) {
  return apiFetch<DashboardSummary>("/dashboard/summary", { token });
}
