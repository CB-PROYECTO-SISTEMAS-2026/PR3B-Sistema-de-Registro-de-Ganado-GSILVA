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
  updateUserVaccinesRequest,
} from "../api";
import type { AuthUser, LoginPayload, SignupPayload } from "../types";
import { ApiError } from "@/lib/api/client";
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
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopSilentRefresh = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const startSilentRefresh = useCallback(() => {
    stopSilentRefresh();
    intervalRef.current = setInterval(() => {
      refreshRequest()
        .then(({ accessToken, user: refreshedUser }) => {
          setToken(accessToken);
          setUser(refreshedUser);
        })
        .catch(() => {
          setToken(null);
          setUser(null);
          stopSilentRefresh();
        });
    }, SILENT_REFRESH_INTERVAL_MS);
  }, [stopSilentRefresh]);

  useEffect(() => {
    refreshRequest()
      .then(({ accessToken, user: restoredUser }) => {
        setToken(accessToken);
        setUser(restoredUser);
        startSilentRefresh();
      })
      .catch(() => {
        setToken(null);
        setUser(null);
      })
      .finally(() => setIsLoading(false));

    return stopSilentRefresh;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setPowerSyncAccessToken(token);
  }, [token]);

  const login = useCallback(
    async (payload: LoginPayload) => {
      const { accessToken, user: loggedUser } = await loginRequest(payload);
      setToken(accessToken);
      setUser(loggedUser);
      startSilentRefresh();
    },
    [startSilentRefresh],
  );

  const signup = useCallback(
    async (payload: SignupPayload) => {
      const { accessToken, user: newUser } = await signupRequest(payload);
      setToken(accessToken);
      setUser(newUser);
      startSilentRefresh();
    },
    [startSilentRefresh],
  );

  const logout = useCallback(async () => {
    stopSilentRefresh();
    setToken(null);
    setUser(null);
    try {
      await logoutRequest();
    } catch (err) {
      if (!(err instanceof ApiError)) throw err;
    }
  }, [stopSilentRefresh]);

  const refreshUser = useCallback(async () => {
    if (!token) {
      return;
    }

    const currentUser = await getCurrentUser(token);
    setUser(currentUser);
  }, [token]);

  const updateUserVaccines = useCallback(
    async (vaccines: string[]) => {
      if (!token) {
        return;
      }

      const { user: updatedUser } = await updateUserVaccinesRequest(token, vaccines);
      setUser(updatedUser);
    },
    [token],
  );

  const value = useMemo<AuthContextValue>(
    () => ({ user, token, isLoading, login, signup, logout, refreshUser, updateUserVaccines }),
    [user, token, isLoading, login, signup, logout, refreshUser, updateUserVaccines],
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
