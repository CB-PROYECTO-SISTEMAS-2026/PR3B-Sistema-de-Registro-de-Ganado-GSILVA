"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { NotificationBell } from "@/components/layout/notifications/NotificationBell";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import { LanguageSwitcher } from "@/i18n/LanguageSwitcher";

function initials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

export function Navbar() {
  const translate = useT();
  const router = useRouter();
  const { user, logout } = useAuth();

  if (!user) return null;

  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b bg-card px-2 py-3 sm:flex-nowrap sm:px-6">
      <span className="hidden text-sm text-muted-foreground sm:inline">
        {user.role === "OWNER"
          ? translate("Plataforma Ganadera")
          : `${translate("Mi espacio")} · ${translate(roleLabels[user.role] ?? "Colaborador")}`}
      </span>

      <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-1 sm:flex-nowrap sm:gap-3">
        <LanguageSwitcher />
        <div className="relative [&>button>svg:first-child]:opacity-0">
          <AssignedTasksNotice key={user.id} />
          <ClipboardList
            aria-hidden="true"
            className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2"
          />
        </div>
        <NotificationBell />
        <ThemeToggle />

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
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              <DropdownMenuLabel>
                {user.firstName} {user.lastName}
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<Link href="/settings" />}>
              <T text="Configuración" />
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => {
                void logout().finally(() => router.push("/login"));
              }}
            >
              <T text="Cerrar sesión" />
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
