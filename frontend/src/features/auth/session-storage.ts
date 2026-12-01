import type { AuthUser } from "./types";

const SESSION_KEY = "arreo.auth.session";
/** Cookie de presencia para middleware (no lleva el JWT). */
export const AUTH_PRESENCE_COOKIE = "arreo-auth";

export interface StoredSession {
  accessToken: string | null;
  user: AuthUser;
}

function setAuthPresenceCookie(present: boolean) {
  if (typeof document === "undefined") return;
  if (present) {
    document.cookie = `${AUTH_PRESENCE_COOKIE}=1; Path=/; SameSite=Lax`;
    return;
  }
  document.cookie = `${AUTH_PRESENCE_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}

function isAuthUser(value: unknown): value is AuthUser {
  if (!value || typeof value !== "object") return false;
  const user = value as AuthUser;
  return (
    typeof user.id === "string" &&
    typeof user.email === "string" &&
    typeof user.firstName === "string" &&
    typeof user.lastName === "string" &&
    typeof user.role === "string"
  );
}

export function readStoredSession(): StoredSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (!isAuthUser(parsed.user)) return null;
    return {
      accessToken: typeof parsed.accessToken === "string" ? parsed.accessToken : null,
      user: parsed.user,
    };
  } catch {
    return null;
  }
}

export function writeStoredSession(session: StoredSession): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  setAuthPresenceCookie(true);
}

export function clearStoredSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(SESSION_KEY);
  setAuthPresenceCookie(false);
}
