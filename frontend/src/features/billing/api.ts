import { apiFetch } from "@/lib/api/client";
import type { BillingSummary, Plan } from "./types";

export function getPlans(token: string) {
  return apiFetch<Plan[]>("/billing/plans", { token });
}

export function getBillingSummary(token: string) {
  return apiFetch<BillingSummary>("/billing/me", { token });
}
