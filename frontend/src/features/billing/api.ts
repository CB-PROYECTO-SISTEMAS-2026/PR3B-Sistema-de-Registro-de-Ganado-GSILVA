import { apiFetch } from "@/lib/api/client";
import type { BillingPeriod, BillingSummary, Plan } from "./types";

export function getPlans(token: string) {
  return apiFetch<Plan[]>("/billing/plans", { token });
}

export function getBillingSummary(token: string) {
  return apiFetch<BillingSummary>("/billing/me", { token });
}

export function createCheckout(token: string, payload: { planKey: string; billingPeriod: BillingPeriod }) {
  return apiFetch<{ url: string }>("/billing/checkout", { method: "POST", token, body: payload });
}

export function openBillingPortal(token: string) {
  return apiFetch<{ url: string }>("/billing/portal", { method: "POST", token });
}

export function changePlan(token: string, payload: { planKey: string; billingPeriod: BillingPeriod }) {
  return apiFetch<{ url: string }>("/billing/change-plan", { method: "POST", token, body: payload });
}

export function cancelSubscription(token: string) {
  return apiFetch<{ canceled: boolean; endDate: string | null }>("/billing/cancel", { method: "POST", token });
}
