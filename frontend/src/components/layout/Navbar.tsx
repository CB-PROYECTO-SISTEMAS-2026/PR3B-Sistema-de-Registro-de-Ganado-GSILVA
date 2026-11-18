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

  const subtitle =
    user.role === "OWNER"
      ? translate("Plataforma Ganadera")
      : `${translate("Mi espacio")} · ${translate(roleLabels[user.role] ?? "Colaborador")}`;

  return (
    <header className="flex min-w-0 items-center justify-between gap-2 border-b bg-card px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
      <span
        className="min-w-0 truncate text-sm text-muted-foreground"
        title={subtitle}
      >
        {subtitle}
      </span>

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
              <DropdownMenuLabel>
                {user.firstName} {user.lastName}
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <div className="space-y-2 px-2 py-1.5 md:hidden">
              <p className="text-xs text-muted-foreground">
                <T text="Idioma" />
              </p>
              <LanguageSwitcher />
            </div>
            <div className="flex items-center justify-between gap-2 px-2 py-1.5 sm:hidden">
              <p className="text-xs text-muted-foreground">
                <T text="Tema" />
              </p>
              <ThemeToggle />
            </div>
            <DropdownMenuSeparator className="md:hidden" />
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
