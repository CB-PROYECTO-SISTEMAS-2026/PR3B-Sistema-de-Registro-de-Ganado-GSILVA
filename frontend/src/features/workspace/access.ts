const staffSections = ["/dashboard", "/activities", "/reports", "/novedades", "/settings"];
export function canAccessWorkspace(role: string, pathname: string) {
  if (role === "OWNER") return true;
  if (role === "PARTNER") return !/(?:^|\/)(?:new|edit)(?:\/|$)/.test(pathname);
  return staffSections.some((section) => pathname === section || pathname.startsWith(`${section}/`));
}
export const roleLabels: Record<string, string> = { OWNER: "Administrador", WORKER: "Trabajador", VETERINARIAN: "Veterinario", PARTNER: "Socio" };
