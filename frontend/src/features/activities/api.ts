import { apiFetch } from "@/lib/api/client";

export type ActivityPriority = "LOW" | "MEDIUM" | "HIGH";
export type ActivityCategory =
  | "WEIGHING"
  | "PREGNANCY_CHECK"
  | "VACCINATION"
  | "CALVING"
  | "INSEMINATION"
  | "PREGNANCY_LOSS";
export type ActivityStatus = "PENDING" | "COMPLETED" | "CANCELLED";

export interface Activity {
  Calving?: {
    id: string;
    date?: string;
    observation?: string | null;
    Breeding?: {
      Mother?: { id: string; tag: string; name: string | null } | null;
    } | null;
    Animals?: {
      id: string;
      tag: string;
      name: string | null;
      gender: string;
    }[];
  } | null;
  PregnancyCheck?: {
    id: string;
    date?: string;
    method?: "RECTAL" | "ULTRASOUND";
    diagnosis?: "PREGNANT" | "NOT_PREGNANT";
    observation?: string | null;
    Breeding?: {
      Mother?: { id: string; tag: string; name: string | null } | null;
    } | null;
  } | null;
  PregnancyLoss?: {
    id: string;
    date?: string;
    type?: "ABORTION" | "EMBRYONIC_LOSS" | "STILLBIRTH" | "OTHER";
    probableCause?: string | null;
    observation?: string | null;
    Breeding?: {
      Mother?: { id: string; tag: string; name: string | null } | null;
    } | null;
  } | null;
  id: string;
  title: string;
  description: string | null;
  priority: ActivityPriority;
  category: ActivityCategory;
  status: ActivityStatus;
  expirationDate: string | null;
  registerDate?: string;
  userId: string;
  responsibleId: string | null;
  User_Activity_responsibleIdToUser?: {
    firstName: string;
    lastName: string;
  } | null;
  Animal?: { id: string; tag: string; name: string | null } | null;
  Vaccination?: {
    date: string;
    observation: string | null;
    Animal: { id: string; tag: string; name: string | null };
    VaccinationDetail: {
      doseAmount: number | null;
      Vaccine: { id: string; name: string; dose: string | null };
    }[];
  } | null;
  Weighting?: {
    date: string;
    observation: string | null;
    details: {
      weight: number;
      date: string | null;
      observation: string | null;
      Animal: { id: string; tag: string; name: string | null };
    }[];
  } | null;
  Breeding?: {
    type: "ARTIFICIAL_INSEMINATION" | "NATURAL_MATING";
    date: string;
    dueDate: string | null;
    Father: {
      id: string;
      tag: string;
      name: string | null;
      breed: string | null;
    } | null;
    Mother: {
      id: string;
      tag: string;
      name: string | null;
      breed: string | null;
    };
  } | null;
}

export interface ActivityPayload {
  title: string;
  description?: string;
  priority: ActivityPriority;
  category: ActivityCategory;
  expirationDate?: string;
  responsibleId?: string;
}

export function listActivities(
  token: string,
  filters: Record<string, string> = {},
) {
  const query = new URLSearchParams(filters).toString();
  return apiFetch<Activity[]>(`/activities${query ? `?${query}` : ""}`, {
    token,
  });
}

export function createActivity(token: string, payload: ActivityPayload) {
  return apiFetch<Activity>("/activities", {
    method: "POST",
    body: payload,
    token,
  });
}

export function updateActivity(
  token: string,
  id: string,
  payload: Partial<ActivityPayload> & { status?: ActivityStatus; completionObservation?: string },
) {
  return apiFetch<Activity>(`/activities/${id}`, {
    method: "PATCH",
    body: payload,
    token,
  });
}

export function deleteActivity(token: string, id: string) {
  return apiFetch<{ message: string }>(`/activities/${id}`, {
    method: "DELETE",
    token,
  });
}
