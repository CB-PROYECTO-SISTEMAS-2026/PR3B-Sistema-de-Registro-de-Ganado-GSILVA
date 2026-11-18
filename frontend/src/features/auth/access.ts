import { canAccessWorkspace } from "@/features/workspace/access";

const STAFF = ["OWNER", "WORKER", "VETERINARIAN"];

export function canAccess(role: string | undefined, pathname: string) {
  return Boolean(role) && canAccessWorkspace(role!, pathname);
}

export function homeFor(role: string | undefined) {
  return role ? "/dashboard" : "/login";
}

export function canManageHerd(role: string | undefined) {
  return Boolean(role) && STAFF.includes(role!);
}
