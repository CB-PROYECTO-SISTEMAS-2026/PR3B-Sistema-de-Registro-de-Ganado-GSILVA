import type { AuthUser } from "./types";

export function hasPermission(
  user: AuthUser | null | undefined,
  permission: string,
): boolean {
  if (!user) return false;
  if (user.role === "OWNER") return true;
  if (user.role === "PARTNER") return permission.endsWith(":read");
  if (Array.isArray(user.permissions))
    return user.permissions.includes(permission);
  return (
    ["WORKER", "VETERINARIAN"].includes(user.role) &&
    [
      "corrales:read",
      "corrales:write",
      "novedades:read",
      "novedades:write",
    ].includes(permission)
  );
}
