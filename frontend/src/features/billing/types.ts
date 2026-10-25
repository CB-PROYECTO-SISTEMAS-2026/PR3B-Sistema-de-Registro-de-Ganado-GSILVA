export type PlanFeature = "OFFLINE" | "REPRODUCTION" | "TASKS" | "FINANCE";

export type BillingPeriod = "MONTHLY" | "YEARLY";

export type SubscriptionStatus = "ACTIVE" | "PAST_DUE" | "CANCELED" | "EXPIRED";

export interface Plan {
  id: string;
  key: string;
  name: string;
  description: string | null;
  monthPrice: number;
  yearPrice: number;
  maxAnimals: number | null;
  maxUsers: number | null;
  maxCorrals: number | null;
  maxAiMessages: number;
  features: PlanFeature[];
  isFree: boolean;
}

export interface UsageItem {
  used: number;
  limit: number | null;
}

export interface BillingSummary {
  plan: Plan;
  subscription: {
    status: SubscriptionStatus;
    billingPeriod: BillingPeriod;
    startDate: string;
    endDate: string | null;
    cancelAtPeriodEnd: boolean;
  } | null;
  usage: {
    animals: UsageItem;
    users: UsageItem;
    corrals: UsageItem;
    aiMessages: UsageItem;
  };
}
