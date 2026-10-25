"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { ApiError } from "@/lib/api/client";
import { getBillingSummary, getPlans } from "../api";
import { primePlanAccess } from "../plan-access-store";
import type { BillingSummary, Plan } from "../types";

interface UseBillingResult {
  plans: Plan[];
  summary: BillingSummary | null;
  isLoading: boolean;
  error: string | null;
  refresh: () => void;
}

export function useBilling(): UseBillingResult {
  const { token, user } = useAuth();
  const userId = user?.id;
  const [plans, setPlans] = useState<Plan[]>([]);
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    Promise.all([getPlans(token), getBillingSummary(token)])
      .then(([nextPlans, nextSummary]) => {
        if (cancelled) return;
        setPlans(nextPlans);
        setSummary(nextSummary);
        if (userId) primePlanAccess(userId, nextPlans, nextSummary);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "No se pudo cargar la suscripción");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, userId, version]);

  const refresh = useCallback(() => setVersion((value) => value + 1), []);

  return { plans, summary, isLoading, error, refresh };
}
