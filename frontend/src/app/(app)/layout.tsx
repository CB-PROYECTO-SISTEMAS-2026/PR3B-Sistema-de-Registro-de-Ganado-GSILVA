"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Sidebar } from "@/components/layout/Sidebar";
import { canAccess, homeFor } from "@/features/auth/access";
import { useAuth } from "@/features/auth/hooks/useAuth";

export default function AppLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading } = useAuth();
  const allowed = canAccess(user?.role, pathname);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
    } else if (user && !allowed && pathname === "/dashboard") {
      router.replace(homeFor(user.role));
    }
  }, [isLoading, user, router, allowed, pathname]);

  if (isLoading || !user) {
    return (
      <div className="flex flex-1 items-center justify-center bg-background text-sm text-foreground/60">
        Cargando...
      </div>
    );
  }

  return (
    <div className="flex flex-1 bg-background text-foreground">
      <Sidebar />
      <div className="flex flex-1 flex-col min-w-0">
        <Navbar />
        <main className="flex-1 overflow-x-hidden">
          {allowed ? (
            children
          ) : (
            <div className="mx-auto max-w-md px-6 py-16 text-center">
              <h1 className="text-xl font-semibold">No tienes acceso a esta sección</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Tu rol no tiene permiso para ver esta página. Si crees que es un error, habla
                con el administrador de la granja.
              </p>
              <Link
                href={homeFor(user.role)}
                className="mt-6 inline-block text-sm font-medium text-primary underline"
              >
                Volver al inicio
              </Link>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
