import { apiFetch } from "@/lib/api/client";

export interface NotificationActor {
  id: string;
  firstName: string;
  lastName: string;
}

export interface NotificationNovelty {
  id: string;
  title: string;
  type: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  actorId: string | null;
  noveltyId: string | null;
  activityId: string | null;
  type: "NOVEDAD" | "SISTEMA" | "ACTIVIDAD";
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  updatedAt: string;
  Actor: NotificationActor | null;
  Novelty: NotificationNovelty | null;
}

export interface NotificationListResponse {
  items: NotificationItem[];
  unreadCount: number;
}

export function listNotifications(token: string) {
  return apiFetch<NotificationListResponse>("/notifications", { token });
}

export function markNotificationRead(token: string, id: string) {
  return apiFetch<NotificationItem>(`/notifications/${id}/read`, {
    method: "PATCH",
    token,
  });
}

export function markAllNotificationsRead(token: string) {
  return apiFetch<{ count: number; message: string }>("/notifications/read-all", {
    method: "PATCH",
    token,
  });
}
