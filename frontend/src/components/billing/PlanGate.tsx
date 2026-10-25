"use client";

import type { ReactNode } from "react";
import { usePlanAccess } from "@/features/billing/hooks/usePlanAccess";
import type { PlanFeature } from "@/features/billing/types";
import { UpgradeNotice } from "./UpgradeNotice";

interface PlanGateProps {
  feature: PlanFeature;
  title: string;
  children: ReactNode;
  fallback?: ReactNode;
  compact?: boolean;
}

export function PlanGate({ feature, title, children, fallback, compact }: PlanGateProps) {
  const { hasFeature, requiredPlanFor, isLoading } = usePlanAccess();

  if (isLoading) return null;
  if (hasFeature(feature)) return <>{children}</>;
  return <>{fallback ?? <UpgradeNotice title={title} requiredPlan={requiredPlanFor(feature)} compact={compact} />}</>;
}
