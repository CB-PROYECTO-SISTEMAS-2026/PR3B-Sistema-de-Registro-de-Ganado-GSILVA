import { getBillingSummary, getPlans } from "./api";
import type { BillingSummary, Plan, PlanFeature, UsageItem } from "./types";

export interface PlanAccessSnapshot {
  userId: string;
  plan: Plan;
  usage: BillingSummary["usage"];
  aiMessages: UsageItem;
  upgradeOptions: Pick<Plan, "key" | "name" | "features">[];
  savedAt: number;
}

const STORAGE_KEY = "arreo.plan-access";
const MAX_AGE_MS = 60 * 1000;

let snapshot: PlanAccessSnapshot | null = null;
let inflight: Promise<PlanAccessSnapshot> | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function persist(next: PlanAccessSnapshot) {
  snapshot = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
  emit();
}

export function subscribePlanAccess(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function readPlanAccess() {
  if (snapshot) return snapshot;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    snapshot = stored ? (JSON.parse(stored) as PlanAccessSnapshot) : null;
  } catch {
    snapshot = null;
  }
  return snapshot;
}

export function primePlanAccess(userId: string, plans: Plan[], summary: BillingSummary) {
  persist({
    userId,
    plan: summary.plan,
    usage: summary.usage,
    aiMessages: summary.usage.aiMessages,
    upgradeOptions: plans.map(({ key, name, features }) => ({ key, name, features })),
    savedAt: Date.now(),
  });
}

export function clearPlanAccess() {
  snapshot = null;
  inflight = null;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {}
  emit();
}

export function loadPlanAccess(token: string, userId: string, force = false) {
  const current = readPlanAccess();
  if (!force && current?.userId === userId && Date.now() - current.savedAt < MAX_AGE_MS) return Promise.resolve(current);
  inflight ??= Promise.all([getPlans(token), getBillingSummary(token)])
    .then(([plans, summary]) => {
      primePlanAccess(userId, plans, summary);
      return readPlanAccess() as PlanAccessSnapshot;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export function requiredPlanFor(feature: PlanFeature, access: PlanAccessSnapshot | null) {
  if (!access) return null;
  const option = access.upgradeOptions.find((plan) => plan.features.includes(feature));
  return option?.name ?? null;
}
