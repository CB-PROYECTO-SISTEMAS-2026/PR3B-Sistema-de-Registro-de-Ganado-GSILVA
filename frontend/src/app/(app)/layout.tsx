"use client";
import { T } from "@/i18n/LanguageProvider";

import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { ChatFab } from "@/components/chat/ChatFab";
import { Navbar } from "@/components/layout/Navbar";
import { Sidebar } from "@/components/layout/Sidebar";
import { SidebarProvider } from "@/components/layout/SidebarContext";
import { SyncConnectionProvider } from "@/features/sync/useSyncConnection";
import { SyncProgressBanner } from "@/features/sync/SyncProgressBanner";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { canAccessWorkspace } from "@/features/workspace/access";
import { PartnerWorkspace } from "@/features/workspace/PartnerWorkspace";

export default function AppLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
    }
  }, [isLoading, user, router]);

  if (isLoading || !user) {
    return (
      <div className="flex flex-1 items-center justify-center bg-background text-sm text-foreground/60">
        <T text="Cargando..." />
      </div>
    );
  }

  return (
    <SidebarProvider className="bg-background text-foreground">
      <SyncConnectionProvider>
      <Sidebar />
        <div className="relative flex min-w-0 flex-1 flex-col bg-background">
          <Navbar />
          <SyncProgressBanner />
          <main className="flex-1 overflow-x-hidden">
          {canAccessWorkspace(user.role, pathname, user.permissions) ? (
            user.role === "PARTNER" ? (
              <PartnerWorkspace pathname={pathname}>{children}</PartnerWorkspace>
            ) : (
              children
            )
          ) : (
            <div className="mx-auto max-w-2xl space-y-4 p-8">
              <h1 className="text-2xl font-semibold">
                <T text="Acceso restringido" />
              </h1>
              <p className="text-muted-foreground">
                <T text="Esta sección es exclusiva de administración. Puedes consultar tus tareas y documentos en tu espacio de trabajo." />
              </p>
              <Link
                href="/dashboard"
                className="inline-block rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground"
              >
                <T text="Ir a mi espacio" />
              </Link>
            </div>
          )}
        </main>
      </div>
      {user.role === "OWNER" && <ChatFab />}
      </SyncConnectionProvider>
    </SidebarProvider>
  );
}
