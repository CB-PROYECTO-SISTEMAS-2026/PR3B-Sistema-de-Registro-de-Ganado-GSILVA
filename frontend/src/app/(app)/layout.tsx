"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ChatFab } from "@/components/chat/ChatFab";
import { Navbar } from "@/components/layout/Navbar";
import { Sidebar } from "@/components/layout/Sidebar";
import { useAuth } from "@/features/auth/hooks/useAuth";

export default function AppLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
    }
  }, [isLoading, user, router]);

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
        <main className="flex-1 overflow-x-hidden">{children}</main>
      </div>
      <ChatFab />
    </div>
  );
}
