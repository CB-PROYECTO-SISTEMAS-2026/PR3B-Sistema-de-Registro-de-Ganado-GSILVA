const ADMIN = ["OWNER"];
const STAFF = ["OWNER", "WORKER", "VETERINARIAN"];
const EVERYONE = ["OWNER", "WORKER", "VETERINARIAN", "PARTNER"];

const ROUTE_ROLES: Array<[string, string[]]> = [
  ["/dashboard", ADMIN],
  ["/users", ADMIN],
  ["/achievements", ADMIN],
  ["/subscription", ADMIN],
  ["/finance", ADMIN],
  ["/animals", STAFF],
  ["/corrales", STAFF],
  ["/activities", EVERYONE],
  ["/reports", EVERYONE],
  ["/settings", EVERYONE],
];

export function canAccess(role: string | undefined, pathname: string) {
  const match = ROUTE_ROLES.find(
    ([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  if (!match) return true;
  return Boolean(role) && match[1].includes(role!);
}

export function homeFor(role: string | undefined) {
  if (role === "OWNER") return "/dashboard";
  if (role === "WORKER" || role === "VETERINARIAN") return "/animals";
  return "/activities";
}

export function canManageHerd(role: string | undefined) {
  return Boolean(role) && STAFF.includes(role!);
}
