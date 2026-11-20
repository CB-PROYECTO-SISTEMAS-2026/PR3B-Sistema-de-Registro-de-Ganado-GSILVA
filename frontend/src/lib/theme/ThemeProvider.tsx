"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type Theme = "light" | "dark" | "system";

const STORAGE_KEY = "grn.theme";

interface ThemeContextValue {
  theme: Theme;
  resolvedTheme: "light" | "dark";
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function readStoredTheme(): Theme {
  if (typeof window === "undefined") return "system";
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === "light" || stored === "dark" || stored === "system"
      ? stored
      : "system";
  } catch {
    return "system";
  }
}

function resolveIsDark(theme: Theme): boolean {
  if (theme === "dark") return true;
  if (theme === "light") return false;
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(readStoredTheme);
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">(() =>
    resolveIsDark(readStoredTheme()) ? "dark" : "light",
  );

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      setThemeState((current) => {
        if (current === "system") {
          const isDark = resolveIsDark("system");
          document.documentElement.classList.toggle("dark", isDark);
          setResolvedTheme(isDark ? "dark" : "light");
        }
        return current;
      });
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  // Respaldo para <input type="date|time|..."> nativos (p. ej. Firefox): abrir picker al clic.
  useEffect(() => {
    const pickerTypes = new Set([
      "date",
      "datetime-local",
      "time",
      "month",
      "week",
    ]);

    function onClick(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof HTMLInputElement)) return;
      if (!pickerTypes.has(target.type)) return;
      if (target.disabled || target.readOnly) return;
      if (typeof target.showPicker !== "function") return;
      try {
        target.showPicker();
      } catch {
        // Ignorar errores del navegador
      }
    }

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  const setTheme = useCallback((next: Theme) => {
    const isDark = resolveIsDark(next);
    document.documentElement.classList.toggle("dark", isDark);
    setThemeState(next);
    setResolvedTheme(isDark ? "dark" : "light");
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {}
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme debe usarse dentro de <ThemeProvider>");
  }
  return context;
}
