"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  getCurrentUser,
  loginRequest,
  logoutRequest,
  refreshRequest,
  signupRequest,
  updateProfileRequest,
  updateUserVaccinesRequest,
} from "../api";
import {
  clearStoredSession,
  readStoredSession,
  writeStoredSession,
} from "../session-storage";
import type { AuthUser, LoginPayload, SignupPayload, UpdateProfilePayload } from "../types";
import { ApiError, registerSessionRecovery } from "@/lib/api/client";
import { setPowerSyncAccessToken } from "@/lib/powersync/access-token";

const SILENT_REFRESH_INTERVAL_MS = 10 * 60 * 1000;

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  signup: (payload: SignupPayload) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateUserVaccines: (vaccines: string[]) => Promise<void>;
  updateProfile: (payload: UpdateProfilePayload) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const userRef = useRef<AuthUser | null>(null);
  const tokenRef = useRef<string | null>(null);
  const refreshPromise = useRef<Promise<boolean> | null>(null);

  const persistSession = useCallback((accessToken: string | null, nextUser: AuthUser | null) => {
    if (!nextUser) {
      clearStoredSession();
      return;
    }
    writeStoredSession({ accessToken, user: nextUser });
  }, []);

  const applySession = useCallback(
    (accessToken: string | null, nextUser: AuthUser | null) => {
      tokenRef.current = accessToken;
      userRef.current = nextUser;
      setToken(accessToken);
      setUser(nextUser);
      // Sincrónico: PowerSync no debe esperar al useEffect para reintentar sync.
      setPowerSyncAccessToken(accessToken);
      persistSession(accessToken, nextUser);
    },
    [persistSession],
  );

  const stopSilentRefresh = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const restoreSession = useCallback(
    (keepOnNetworkError = Boolean(userRef.current)) => {
      if (refreshPromise.current) return refreshPromise.current;
      const pending = (async () => {
        try {
          const { accessToken, user: restoredUser } = await refreshRequest();
          applySession(accessToken, restoredUser);
          return true;
        } catch (error) {
          if (isUnauthorized(error)) {
            // Si la cookie de refresh no se envió (por ejemplo al volver de un sitio externo como Stripe),
            // validamos primero si el accessToken guardado sigue vigente antes de cerrar sesión.
            const existingToken = tokenRef.current;
            if (existingToken) {
              try {
                const currentUser = await getCurrentUser(existingToken);
                applySession(existingToken, currentUser);
                return true;
              } catch (meError) {
                if (!isUnauthorized(meError) && keepOnNetworkError) {
                  return true;
                }
              }
            }
            applySession(null, null);
            return false;
          }
          if (!keepOnNetworkError) {
            applySession(null, null);
            return false;
          }
          return true;
        }
      })();
      refreshPromise.current = pending;
      const clear = () => { if (refreshPromise.current === pending) refreshPromise.current = null; };
      void pending.then(clear, clear);
      return pending;
    },
    [applySession],
  );

  const startSilentRefresh = useCallback(() => {
    stopSilentRefresh();
    intervalRef.current = setInterval(() => {
      void restoreSession().then((ok) => {
        if (!ok) stopSilentRefresh();
      });
    }, SILENT_REFRESH_INTERVAL_MS);
  }, [restoreSession, stopSilentRefresh]);

  useEffect(() => registerSessionRecovery(async (failedToken) => {
    if (!userRef.current) return null;
    if (tokenRef.current && tokenRef.current !== failedToken) return tokenRef.current;
    const valid = await restoreSession();
    if (!valid) stopSilentRefresh();
    // A network failure may preserve the offline session, but that stale token
    // must not be used to replay an authenticated operation.
    return valid && tokenRef.current !== failedToken ? tokenRef.current : null;
  }), [restoreSession, stopSilentRefresh]);

  useEffect(() => {
    const cached = readStoredSession();
    if (cached) {
      applySession(cached.accessToken, cached.user);
    }

    void restoreSession(Boolean(cached))
      .then((ok) => {
        if (ok && (userRef.current || cached)) {
          startSilentRefresh();
        }
      })
      .finally(() => setIsLoading(false));

    const handleOnline = () => {
      if (!userRef.current && !tokenRef.current) return;
      void restoreSession().then((ok) => {
        if (ok) startSilentRefresh();
        else stopSilentRefresh();
      });
    };
    window.addEventListener("online", handleOnline);
    const handleVisible = () => { if (document.visibilityState === "visible") handleOnline(); };
    window.addEventListener("focus", handleOnline);
    document.addEventListener("visibilitychange", handleVisible);

    return () => {
      stopSilentRefresh();
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("focus", handleOnline);
      document.removeEventListener("visibilitychange", handleVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setPowerSyncAccessToken(token);
  }, [token]);

  const login = useCallback(
    async (payload: LoginPayload) => {
      const { accessToken, user: loggedUser } = await loginRequest(payload);
      applySession(accessToken, loggedUser);
      startSilentRefresh();
    },
    [applySession, startSilentRefresh],
  );

  const signup = useCallback(
    async (payload: SignupPayload) => {
      const { accessToken, user: newUser } = await signupRequest(payload);
      applySession(accessToken, newUser);
      startSilentRefresh();
    },
    [applySession, startSilentRefresh],
  );

  const logout = useCallback(async () => {
    stopSilentRefresh();
    applySession(null, null);
    try {
      await logoutRequest();
    } catch (err) {
      if (!(err instanceof ApiError)) throw err;
    }
  }, [applySession, stopSilentRefresh]);

  const refreshUser = useCallback(async () => {
    const accessToken = tokenRef.current;
    if (!accessToken) {
      return;
    }

    const currentUser = await getCurrentUser(accessToken);
    applySession(accessToken, currentUser);
  }, [applySession]);

  const updateUserVaccines = useCallback(
    async (vaccines: string[]) => {
      const accessToken = tokenRef.current;
      if (!accessToken) {
        return;
      }

      const { user: updatedUser } = await updateUserVaccinesRequest(accessToken, vaccines);
      applySession(accessToken, updatedUser);
    },
    [applySession],
  );

  const updateProfile = useCallback(
    async (payload: UpdateProfilePayload) => {
      const accessToken = tokenRef.current;
      if (!accessToken) {
        return;
      }

      const { user: updatedUser } = await updateProfileRequest(accessToken, payload);
      applySession(accessToken, updatedUser);
    },
    [applySession],
  );

  const value = useMemo<AuthContextValue>(
    () => ({ user, token, isLoading, login, signup, logout, refreshUser, updateUserVaccines, updateProfile }),
    [user, token, isLoading, login, signup, logout, refreshUser, updateUserVaccines, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  }
  return context;
}
