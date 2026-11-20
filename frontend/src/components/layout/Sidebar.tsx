"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import {
  AlertCircle,
  BarChart3,
  Beef,
  Bot,
  CalendarDays,
  CreditCard,
  Fence,
  LayoutDashboard,
  PanelLeft,
  Settings,
  Trophy,
  Users,
  Wallet,
} from "lucide-react";
import { cn } from "cn";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { canAccessWorkspace } from "@/features/workspace/access";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  enabled: boolean;
  roles?: string[];
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Tablero",
    href: "/dashboard",
    icon: LayoutDashboard,
    enabled: true,
  },
  { label: "Animales", href: "/animals", icon: Beef, enabled: true },
  { label: "Corrales", href: "/corrales", icon: Fence, enabled: true },
  {
    label: "Actividades",
    href: "/activities",
    icon: CalendarDays,
    enabled: true,
  },
  {
    label: "Novedades",
    href: "/novedades",
    icon: AlertCircle,
    enabled: true,
    roles: ["OWNER", "WORKER", "VETERINARIAN", "PARTNER"],
  },
  { label: "Usuarios", href: "/users", icon: Users, enabled: true },
  {
    label: "Finanzas",
    href: "/finanzas",
    icon: Wallet,
    enabled: true,
    roles: ["OWNER", "PARTNER"],
  },
  { label: "Reportes", href: "/reports", icon: BarChart3, enabled: true },
  { label: "Asistente", href: "/chat", icon: Bot, enabled: true },
  { label: "Logros", href: "/achievements", icon: Trophy, enabled: true },
  {
    label: "Suscripción",
    href: "/subscription",
    icon: CreditCard,
    enabled: true,
  },
  { label: "Configuración", href: "/settings", icon: Settings, enabled: true },
];

const SIDEBAR_COLLAPSED_KEY = "arreo.sidebar.collapsed";

export function Sidebar() {
  const translate = useT();
  const pathname = usePathname();
  const { user } = useAuth();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1");
    } catch {
      // ignore storage errors
    }
  }, []);

  const setCollapsedAndPersist = (next: boolean) => {
    setCollapsed(next);
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
    } catch {
      // ignore storage errors
    }
  };

  const toggleCollapsed = () => setCollapsedAndPersist(!collapsed);

  const navItems =
    user?.role === "OWNER" || user?.role === "PARTNER"
      ? NAV_ITEMS
      : NAV_ITEMS.filter((item) => {
        if (Array.isArray(user?.permissions)) return canAccessWorkspace(user.role, item.href, user.permissions);
        if (item.roles?.length) return item.roles.includes(user?.role ?? "");
        return [
          "/dashboard",
          "/reports",
          "/activities",
          "/settings",
        ].includes(item.href);
      });

  return (
    <>
      {/* Always reserve the collapsed rail width so content never shifts */}
      <div className="w-16 shrink-0" aria-hidden="true" />

      {!collapsed && (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-black/40"
          aria-label={translate("Cerrar menú")}
          onClick={() => setCollapsedAndPersist(true)}
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex flex-col border-r bg-card transition-[width] duration-200 ease-in-out",
          collapsed ? "w-16" : "w-60 shadow-xl",
        )}
      >
        <div
          className={cn(
            "flex items-center border-b py-4",
            collapsed ? "justify-center px-2" : "gap-2 px-3",
          )}
        >
          {!collapsed && (
            <>
              <Image src="/logo.svg" alt="Logo" width={28} height={28} unoptimized />
              <span className="min-w-0 flex-1 truncate text-base font-semibold tracking-tight">
                <T text="Arreo" />
              </span>
            </>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={toggleCollapsed}
            title={collapsed ? translate("Expandir menú") : translate("Colapsar menú")}
            aria-label={collapsed ? translate("Expandir menú") : translate("Colapsar menú")}
            aria-expanded={!collapsed}
          >
            <PanelLeft className="size-4" />
          </Button>
        </div>

        <nav
          className={cn(
            "flex flex-1 flex-col gap-1 overflow-y-auto py-4",
            collapsed ? "items-center px-2" : "px-3",
          )}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            const label = !['OWNER', 'PARTNER'].includes(user?.role ?? '') && item.href === "/dashboard"
              ? translate("Mi espacio")
              : !['OWNER', 'PARTNER'].includes(user?.role ?? '') && item.href === "/reports"
                ? translate("Mis documentos")
                : translate(item.label);

            if (!item.enabled) {
              return (
                <Button
                  key={item.href}
                  type="button"
                  variant="ghost"
                  disabled
                  title={translate("Próximamente")}
                  className={cn(
                    "text-muted-foreground/60",
                    collapsed ? "size-9 justify-center px-0" : "w-full justify-start gap-3 px-3",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {!collapsed && translate(item.label)}
                </Button>
              );
            }

            return (
              <Button
                key={item.href}
                type="button"
                render={<Link href={item.href} />}
                nativeButton={false}
                variant={isActive ? "default" : "ghost"}
                title={collapsed ? label : undefined}
                className={cn(
                  collapsed ? "size-9 justify-center px-0" : "w-full justify-start gap-3 px-3",
                )}
              >
                <Icon className="h-4 w-4" />
                {!collapsed && label}
              </Button>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
