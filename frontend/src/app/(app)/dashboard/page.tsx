"use client";

import { useAuth } from "@/features/auth/hooks/useAuth";

export default function DashboardPage() {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="text-2xl font-semibold tracking-tight">
        Bienvenido, {user?.firstName}
      </h1>
      <p className="mt-2 text-sm text-foreground/70">
        Este es un panel provisional. Cuando se agreguen los módulos de
        animales, corrales y actividades, aquí irá el resumen del hato.
      </p>
    </div>
  );
}
