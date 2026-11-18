export const PERMISSIONS = {
  CORRALES_READ: 'corrales:read',
  CORRALES_WRITE: 'corrales:write',
  CORRALES_DELETE: 'corrales:delete',
  NOVEDADES_READ: 'novedades:read',
  NOVEDADES_WRITE: 'novedades:write',
  NOVEDADES_DELETE: 'novedades:delete',
  FINANZAS_READ: 'finanzas:read',
  FINANZAS_WRITE: 'finanzas:write',
  FINANZAS_DELETE: 'finanzas:delete',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

// TEMPORAL: esta traducción de rol -> permisos debe reemplazarse cuando exista
// el modelo dinámico de Role/permissions de US5.
const TEMPORARY_ROLE_TO_PERMISSIONS: Record<string, Permission[]> = {
  OWNER: Object.values(PERMISSIONS),
  WORKER: [
    PERMISSIONS.CORRALES_READ,
    PERMISSIONS.CORRALES_WRITE,
    PERMISSIONS.NOVEDADES_READ,
    PERMISSIONS.NOVEDADES_WRITE,
  ],
  VETERINARIAN: [
    PERMISSIONS.CORRALES_READ,
    PERMISSIONS.CORRALES_WRITE,
    PERMISSIONS.NOVEDADES_READ,
    PERMISSIONS.NOVEDADES_WRITE,
  ],
  PARTNER: [
    PERMISSIONS.CORRALES_READ,
    PERMISSIONS.NOVEDADES_READ,
    PERMISSIONS.FINANZAS_READ,
  ],
};

export function getUserPermissions(
  role?: string | null,
  explicitPermissions?: string[] | null,
): string[] {
  if (String(role ?? '').toUpperCase() === 'OWNER') return Object.values(PERMISSIONS);
  if (String(role ?? '').toUpperCase() !== 'PARTNER' && Array.isArray(explicitPermissions)) {
    return [...new Set(explicitPermissions)];
  }

  const normalizedRole = String(role ?? '').toUpperCase();
  return [...new Set(TEMPORARY_ROLE_TO_PERMISSIONS[normalizedRole] ?? [])];
}
