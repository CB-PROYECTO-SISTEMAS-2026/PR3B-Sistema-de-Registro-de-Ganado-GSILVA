import { apiFetch } from "@/lib/api/client";

export type UserRole = "OWNER" | "WORKER" | "VETERINARIAN" | "PARTNER";

export interface StaffUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  status: "ACTIVE" | "INACTIVE";
}

export interface CreateStaffPayload {
  firstName: string;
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

export function deleteStaff(token: string, id: string) {
  return apiFetch<{ message: string }>(`/users/${id}`, { method: "DELETE", token });
}
