import Link from "next/link";

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-full max-w-lg flex-col items-start gap-4 px-6 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Sin conexión</h1>
      <p className="text-sm leading-6 text-foreground/70">
        Esta página aún no está en caché. Abre el hato o registra un animal
        mientras tengas señal; después podrás usar esas pantallas sin internet.
      </p>
      <Link
        href="/animals"
        className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white"
      >
        Ir al hato
      </Link>
    </main>
  );
}
