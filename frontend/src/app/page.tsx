import Link from "next/link";

const features = [
  {
    title: "Funciona sin conexión",
    description:
      "Registra pesajes, vacunas y traslados desde el campo. Los datos se sincronizan solos al recuperar señal.",
  },
  {
    title: "Control del hato",
    description:
      "Animales, corrales y su historial completo organizados en un solo lugar, siempre actualizados.",
  },
  {
    title: "Ingresos y gastos",
    description:
      "Ventas, compras y balance de la granja con reportes claros para tomar mejores decisiones.",
  },
  {
    title: "Asistente inteligente",
    description:
      "Pregunta en lenguaje natural por el estado del hato y obtén respuestas al instante.",
  },
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col bg-background text-foreground">
      <header className="border-b border-black/10 dark:border-white/10">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4">
          <span className="text-lg font-semibold tracking-tight">
            Registro de Ganado
          </span>
          <nav className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-md px-4 py-2 text-sm font-medium text-foreground/80 transition hover:text-foreground"
            >
              Iniciar sesión
            </Link>
            <Link
              href="/signup"
              className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-700"
            >
              Crear cuenta
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 px-6 py-24 sm:py-32">
          <span className="rounded-full bg-emerald-600/10 px-3 py-1 text-sm font-medium text-emerald-700 dark:text-emerald-400">
            Hecho para el trabajo de campo
          </span>
          <h1 className="max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
            Lleva el control de tu ganado, con o sin internet.
          </h1>
          <p className="max-w-xl text-lg leading-8 text-foreground/70">
            Una sola plataforma para registrar animales, actividades, salud,
            ventas y compras de la granja — pensada para zonas rurales sin
            señal constante.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link
              href="/signup"
              className="rounded-md bg-emerald-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              Comenzar ahora
            </Link>
            <Link
              href="/login"
              className="rounded-md border border-black/10 px-6 py-3 text-sm font-semibold transition hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/5"
            >
              Ya tengo cuenta
            </Link>
          </div>
        </section>

        <section className="border-t border-black/10 dark:border-white/10">
          <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-8 px-6 py-20 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <div key={feature.title} className="flex flex-col gap-2">
                <h2 className="text-base font-semibold">{feature.title}</h2>
                <p className="text-sm leading-6 text-foreground/70">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-black/10 px-6 py-8 text-center text-sm text-foreground/60 dark:border-white/10">
        Sistema de Registro de Ganado — Proyecto universitario PR3B
      </footer>
    </div>
  );
}
