"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { ClipboardList, LogOut, PanelLeftIcon, Settings, User } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { NotificationBell } from "@/components/layout/notifications/NotificationBell";
import { useSidebar } from "@/components/layout/SidebarContext";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { AssignedTasksNotice } from "@/features/activities/components/AssignedTasksNotice";
import { roleLabels } from "@/features/workspace/access";
import { SyncConnectionBadge } from "@/features/sync/SyncConnectionBadge";
import { LanguageSwitcher } from "@/i18n/LanguageSwitcher";

function initials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

export function Navbar() {
  const translate = useT();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { open, state, toggle } = useSidebar();

  if (!user) return null;

  const subtitle =
    user.role === "OWNER"
      ? translate("Plataforma Ganadera")
      : `${translate("Mi espacio")} · ${translate(roleLabels[user.role] ?? "Colaborador")}`;

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b bg-card px-3 sm:h-16 sm:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          data-sidebar="trigger"
          data-slot="sidebar-trigger"
          onClick={toggle}
          title={open ? translate("Colapsar menú") : translate("Expandir menú")}
          aria-label={open ? translate("Colapsar menú") : translate("Expandir menú")}
          aria-expanded={open}
          aria-controls="app-sidebar"
        >
          <PanelLeftIcon className="size-4" />
          <span className="sr-only">
            {open ? translate("Colapsar menú") : translate("Expandir menú")}
          </span>
        </Button>
        <div className="mx-1 hidden h-4 w-px bg-border sm:block" aria-hidden />
        <span
          className="min-w-0 truncate text-sm text-muted-foreground"
          title={subtitle}
          data-state={state}
        >
          {subtitle}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
        <div className="hidden md:block">
          <LanguageSwitcher />
        </div>
        <div className="relative [&>button>svg:first-child]:opacity-0">
          <AssignedTasksNotice key={user.id} />
          <ClipboardList
            aria-hidden="true"
            className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2"
          />
        </div>
        {user.role !== "PARTNER" && <NotificationBell />}
        <div className="hidden sm:block">
          <ThemeToggle />
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={<button type="button" className="rounded-full" />}
          >
            <Avatar>
              <AvatarFallback className="bg-primary text-primary-foreground">
                {initials(user.firstName, user.lastName)}
              </AvatarFallback>
            </Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-48">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="flex items-center gap-2">
                <User className="size-4 text-muted-foreground" />
                <span className="truncate">
                  {user.firstName} {user.lastName}
                </span>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <SyncConnectionBadge />
            <DropdownMenuSeparator />
            <div className="px-2 py-1.5 md:hidden">
              <LanguageSwitcher variant="menu" />
            </div>
            <div className="flex items-center justify-between gap-2 px-2 py-1.5 sm:hidden">
              <p className="text-xs text-muted-foreground">
                <T text="Tema" />
              </p>
              <ThemeToggle />
            </div>
            <DropdownMenuSeparator className="md:hidden" />
            <DropdownMenuItem render={<Link href="/settings" />}>
              <Settings />
              <T text="Configuración" />
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => {
                void logout().finally(() => router.push("/login"));
              }}
            >
              <LogOut />
              <T text="Cerrar sesión" />
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
