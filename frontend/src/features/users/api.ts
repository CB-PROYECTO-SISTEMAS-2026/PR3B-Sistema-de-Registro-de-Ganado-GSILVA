import { apiFetch } from "@/lib/api/client";

export type UserRole = "OWNER" | "WORKER" | "VETERINARIAN" | "PARTNER";

export interface StaffUser {
  id: string;
  firstName: string;
  secondName?: string | null;
  lastName: string;
  email: string;
  role: UserRole;
  status: "ACTIVE" | "INACTIVE";
}

export interface CreateStaffPayload {
  firstName: string;
  secondName?: string;
  lastName: string;
  email: string;
  password: string;
  role: UserRole;
}

export function listStaff(token: string) {
  return apiFetch<StaffUser[]>("/users", { token });
}

export function createStaff(token: string, payload: CreateStaffPayload) {
  return apiFetch<StaffUser>("/users", { method: "POST", body: payload, token });
}

export function updateStaff(
  token: string,
  id: string,
  payload: Partial<Pick<StaffUser, "firstName" | "secondName" | "lastName" | "email" | "role" | "status">>,
) {
  return apiFetch<StaffUser>(`/users/${id}`, { method: "PATCH", body: payload, token });
}

export function deleteStaff(token: string, id: string) {
  return apiFetch<{ message: string }>(`/users/${id}`, { method: "DELETE", token });
}
