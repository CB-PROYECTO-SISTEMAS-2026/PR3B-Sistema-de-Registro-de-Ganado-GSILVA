"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cn } from "cn";

const SIDEBAR_COLLAPSED_KEY = "arreo.sidebar.collapsed";
const SIDEBAR_WIDTH = "15rem";

type SidebarContextValue = {
  open: boolean;
  state: "expanded" | "collapsed";
  setOpen: (open: boolean) => void;
  toggle: () => void;
};

const SidebarContext = createContext<SidebarContextValue | null>(null);

export function SidebarProvider({
  children,
  className,
  style,
  defaultOpen = true,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  defaultOpen?: boolean;
}) {
  const [open, setOpenState] = useState(defaultOpen);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
      if (saved === "1") setOpenState(false);
      if (saved === "0") setOpenState(true);
    } catch {
      // ignore storage errors
    }
  }, []);

  const setOpen = useCallback((next: boolean) => {
    setOpenState(next);
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "0" : "1");
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggle = useCallback(() => {
    setOpenState((current) => {
      const next = !current;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "0" : "1");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const state: SidebarContextValue["state"] = open
    ? "expanded"
    : "collapsed";

  const value = useMemo<SidebarContextValue>(
    () => ({ open, state, setOpen, toggle }),
    [open, state, setOpen, toggle],
  );

  return (
    <SidebarContext.Provider value={value}>
      <div
        data-slot="sidebar-wrapper"
        style={
          {
            "--sidebar-width": SIDEBAR_WIDTH,
            ...style,
          } as CSSProperties
        }
        className={cn(
          "group/sidebar-wrapper flex min-h-svh w-full flex-1",
          className,
        )}
      >
        {children}
      </div>
    </SidebarContext.Provider>
  );
}

export function useSidebar() {
  const ctx = useContext(SidebarContext);
  if (!ctx) {
    throw new Error("useSidebar must be used within SidebarProvider");
  }
  return ctx;
}
