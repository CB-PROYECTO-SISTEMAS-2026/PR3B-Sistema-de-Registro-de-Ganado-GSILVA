"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { ApiError } from "@/lib/api/client";
import { loadPlanAccess, readPlanAccess, requiredPlanFor, subscribePlanAccess } from "../plan-access-store";
import type { PlanFeature } from "../types";

export function usePlanAccess() {
  const { token, user } = useAuth();
  const userId = user?.id ?? null;
  const stored = useSyncExternalStore(subscribePlanAccess, readPlanAccess, () => null);
  const access = stored && stored.userId === userId ? stored : null;
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !userId) return;
    let cancelled = false;
    loadPlanAccess(token, userId)
      .then(() => {
        if (!cancelled) setError(null);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "No se pudo verificar el plan");
      });
    return () => {
      cancelled = true;
    };
  }, [token, userId]);

  const refresh = useCallback(() => {
    if (token && userId) loadPlanAccess(token, userId, true).catch(() => undefined);
  }, [token, userId]);

  const hasFeature = useCallback((feature: PlanFeature) => access?.plan.features.includes(feature) ?? false, [access]);
  const requiredPlan = useCallback((feature: PlanFeature) => requiredPlanFor(feature, access), [access]);

  return {
    plan: access?.plan ?? null,
    aiMessages: access?.aiMessages ?? null,
    isLoading: !access && !error && Boolean(token),
    isStale: Boolean(access && error),
    error,
    hasFeature,
    requiredPlanFor: requiredPlan,
    refresh,
  };
}
