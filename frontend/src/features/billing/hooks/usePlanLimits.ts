"use client";

import { useCallback } from "react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { loadPlanAccess } from "../plan-access-store";

export type LimitedResource = "animals" | "users" | "corrals";

const resourceNames: Record<LimitedResource, { singular: string; plural: string }> = {
  animals: { singular: "animal", plural: "animales" },
  users: { singular: "usuario", plural: "usuarios" },
  corrals: { singular: "corral", plural: "corrales" },
};

export interface LimitCheck {
  allowed: boolean;
  remaining: number | null;
  message: string | null;
}

const unrestricted: LimitCheck = { allowed: true, remaining: null, message: null };

export function limitMessage(planName: string, resource: LimitedResource, limit: number) {
  const name = resourceNames[resource];
  return `Tu plan ${planName} permite ${limit === 1 ? `1 ${name.singular}` : `${limit} ${name.plural}`}. Mejora tu plan en Suscripción para agregar más.`;
}

export function usePlanLimits() {
  const { token, user } = useAuth();

  const check = useCallback(async (resource: LimitedResource, adding = 1): Promise<LimitCheck> => {
    if (!token || !user) return unrestricted;
    if (typeof navigator !== "undefined" && !navigator.onLine) return unrestricted;
    try {
      const access = await loadPlanAccess(token, user.id, true);
      const { used, limit } = access.usage[resource];
      if (limit === null) return unrestricted;
      const remaining = Math.max(0, limit - used);
      return { allowed: adding <= remaining, remaining, message: limitMessage(access.plan.name, resource, limit) };
    } catch {
      return unrestricted;
    }
  }, [token, user]);

  return { check };
}
