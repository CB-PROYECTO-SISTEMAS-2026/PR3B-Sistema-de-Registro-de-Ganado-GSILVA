import { apiFetch } from "@/lib/api/client";

export type UserRole = "OWNER" | "WORKER" | "VETERINARIAN" | "PARTNER";
/** Roles assignable by OWNER when creating/updating farm staff. */
export type AssignableStaffRole = "WORKER" | "PARTNER";

export interface StaffUser {
  id: string;
  firstName: string;
  secondName?: string | null;
  lastName: string;
  email: string;
  role: UserRole;
  status: "ACTIVE" | "INACTIVE";
  customRoleId?: string | null;
  CustomRole?: { id: string; name: string } | null;
}

export interface CreateStaffPayload {
  firstName: string;
  secondName?: string;
  lastName: string;
  email: string;
  password: string;
  role: AssignableStaffRole;
  customRoleId?: string | null;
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
  payload: Partial<
    Pick<StaffUser, "firstName" | "secondName" | "lastName" | "email" | "status" | "customRoleId">
  > & { role?: AssignableStaffRole },
) {
  return apiFetch<StaffUser>(`/users/${id}`, { method: "PATCH", body: payload, token });
}

export function deleteStaff(token: string, id: string) {
  return apiFetch<{ message: string }>(`/users/${id}`, { method: "DELETE", token });
}

export interface CustomRole { id: string; name: string; permissions: { permission: string }[] }
export function listRoles(token: string) { return apiFetch<CustomRole[]>("/users/roles", { token }); }
export function createRole(token: string, body: { name: string; permissions: string[] }) {
  return apiFetch<CustomRole>("/users/roles", { method: "POST", token, body });
}
