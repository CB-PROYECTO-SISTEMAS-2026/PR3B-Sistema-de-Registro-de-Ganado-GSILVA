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

export function Sidebar() {
  const translate = useT();
  const pathname = usePathname();
  const { user } = useAuth();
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
    <aside className="flex w-60 shrink-0 flex-col border-r bg-card">
      <div className="flex items-center gap-2 border-b px-5 py-4">
        <Image src="/logo.svg" alt="Logo" width={28} height={28} unoptimized />
        <span className="text-base font-semibold tracking-tight">
          <T text="Arreo" />
        </span>
      </div>

      <nav className="flex flex-1 flex-col gap-1 px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;

          if (!item.enabled) {
            return (
              <Button
                key={item.href}
                type="button"
                variant="ghost"
                disabled
                title={translate("Próximamente")}
                className="w-full justify-start gap-3 px-3 text-muted-foreground/60"
              >
                <Icon className="h-4 w-4" />
                {translate(item.label)}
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
              className="w-full justify-start gap-3 px-3"
            >
              <Icon className="h-4 w-4" />
              {!['OWNER', 'PARTNER'].includes(user?.role ?? '') && item.href === "/dashboard"
                ? translate("Mi espacio")
                : !['OWNER', 'PARTNER'].includes(user?.role ?? '') && item.href === "/reports"
                  ? translate("Mis documentos")
                  : translate(item.label)}
            </Button>
          );
        })}
      </nav>
    </aside>
  );
}
