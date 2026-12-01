const staffSections = ["/dashboard", "/activities", "/reports", "/novedades", "/settings"];
export function canAccessWorkspace(role: string, pathname: string, permissions?: string[]) {
  if (role === "OWNER") return true;
  if (role === "PARTNER") return !/(?:^|\/)(?:new|edit)(?:\/|$)/.test(pathname);
  if (Array.isArray(permissions)) {
    const section = pathname.split('/')[1];
    if (['corrales', 'finanzas', 'novedades'].includes(section)) return permissions.includes(`${section}:read`);
  }
  return staffSections.some((section) => pathname === section || pathname.startsWith(`${section}/`));
}
export const roleLabels: Record<string, string> = {
  OWNER: "Administrador",
  WORKER: "Trabajador",
  VETERINARIAN: "Trabajador",
  PARTNER: "Socio",
};
