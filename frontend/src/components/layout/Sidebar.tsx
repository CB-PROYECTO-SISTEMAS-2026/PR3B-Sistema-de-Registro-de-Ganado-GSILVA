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
  Settings,
  Trophy,
  Users,
  Wallet,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/hooks/useAuth";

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

export function Sidebar() {
  const translate = useT();
  const pathname = usePathname();
  const { user } = useAuth();
  const navItems =
    user?.role === "OWNER"
      ? NAV_ITEMS
      : NAV_ITEMS.filter((item) => {
        if (item.roles?.length) return item.roles.includes(user?.role ?? "");
        return [
          "/dashboard",
          "/reports",
          "/activities",
          "/settings",
        ].includes(item.href);
      });

  return (
    <aside className="flex w-12 shrink-0 flex-col border-r bg-card sm:w-60">
      <div className="flex items-center justify-center gap-2 border-b px-2 py-4 sm:justify-start sm:px-5">
        <Image src="/logo.svg" alt="Logo" width={28} height={28} unoptimized />
        <span className="hidden text-base font-semibold tracking-tight sm:inline">
          <T text="Arreo" />
        </span>
      </div>

      <nav className="flex flex-1 flex-col gap-1 px-1 py-4 sm:px-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          const label =
            user?.role !== "OWNER" && item.href === "/dashboard"
              ? translate("Mi espacio")
              : user?.role !== "OWNER" && item.href === "/reports"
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
                aria-label={translate(item.label)}
                className="w-full justify-center gap-0 px-0 text-muted-foreground/60 sm:justify-start sm:gap-3 sm:px-3"
              >
                <Icon className="h-4 w-4" />
                <span className="sr-only sm:not-sr-only">
                  {translate(item.label)}
                </span>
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
              title={label}
              aria-label={label}
              className="w-full justify-center gap-0 px-0 sm:justify-start sm:gap-3 sm:px-3"
            >
              <Icon className="h-4 w-4" />
              <span className="sr-only sm:not-sr-only">
                {label}
              </span>
            </Button>
          );
        })}
      </nav>
    </aside>
  );
}
