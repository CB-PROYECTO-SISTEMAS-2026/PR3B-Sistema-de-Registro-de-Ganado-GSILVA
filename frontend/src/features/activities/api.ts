import { apiFetch } from "@/lib/api/client";

export type ActivityPriority = "LOW" | "MEDIUM" | "HIGH";
export type ActivityCategory = "WEIGHING" | "PREGNANCY_CHECK" | "VACCINATION" | "GENERAL" | "CALVING";
export type ActivityStatus = "PENDING" | "COMPLETED" | "CANCELLED";

export interface Activity {
  id: string;
  title: string;
  description: string | null;
  priority: ActivityPriority;
  category: ActivityCategory;
  status: ActivityStatus;
  expirationDate: string | null;
  responsibleId: string | null;
  User_Activity_responsibleIdToUser?: { firstName: string; lastName: string } | null;
}

export interface ActivityPayload {
  title: string;
  description?: string;
  priority: ActivityPriority;
  category: ActivityCategory;
  expirationDate?: string;
  responsibleId?: string;
}

export function listActivities(token: string, filters: Record<string, string> = {}) {
  const query = new URLSearchParams(filters).toString();
  return apiFetch<Activity[]>(`/activities${query ? `?${query}` : ""}`, { token });
}

export function createActivity(token: string, payload: ActivityPayload) {
  return apiFetch<Activity>("/activities", { method: "POST", body: payload, token });
}

export function updateActivity(token: string, id: string, payload: Partial<ActivityPayload> & { status?: ActivityStatus }) {
  return apiFetch<Activity>(`/activities/${id}`, { method: "PATCH", body: payload, token });
}

export function deleteActivity(token: string, id: string) {
  return apiFetch<{ message: string }>(`/activities/${id}`, { method: "DELETE", token });
}
