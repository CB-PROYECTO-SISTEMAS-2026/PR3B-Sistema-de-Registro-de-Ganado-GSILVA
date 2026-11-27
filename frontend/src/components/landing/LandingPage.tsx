"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  Check,
  Leaf,
  Menu,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  WifiOff,
  X,
} from "lucide-react";
import { ArreoCowMark } from "@/components/ui/ArreoLogo";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Separator } from "@/components/ui/separator";
import { LanguageSwitcher } from "@/i18n/LanguageSwitcher";
import { useLanguage } from "@/i18n/LanguageProvider";
import { useTheme } from "@/lib/theme/ThemeProvider";

const HERO = "/images/landing/geio-tischler-dQhZPkTaz2Y.jpg";
const MOBILE_APP_PREVIEW = "/images/landing/arreo-mobile-dashboard.jpeg";
const SERVICE = "/images/landing/daniel-quiceno-m-4MQtWCxUrYc-unsplash.jpg";
const ASSISTANT = "/images/landing/jutta-elisabeth-34A64pR3BKQ-unsplash.jpg";
const CTA = "/images/landing/nareeta-martin-lYswtrZNv1c-unsplash.jpg";

const GREEN = "#22C55E";
const INK = "#181A1B";

type LandingPalette = {
  page: string;
  header: string;
  headerText: string;
  headerMuted: string;
  headerBorder: string;
  headerControlBg: string;
  headerControlBorder: string;
  upper: string;
  lower: string;
  surface: string;
  surfaceHover: string;
  text: string;
  muted: string;
  border: string;
  badgeBg: string;
  badgeText: string;
  faqOpen: string;
  featureText: string;
  ctaBorder: string;
  ctaText: string;
  separator: string;
};

const darkPalette: LandingPalette = {
  page: "#0F1011",
  header: "#1C2A22",
  headerText: "#FFFFFF",
  headerMuted: "rgba(255,255,255,0.9)",
  headerBorder: "rgba(255,255,255,0.05)",
  headerControlBg: "rgba(255,255,255,0.05)",
  headerControlBorder: "rgba(255,255,255,0.15)",
  upper: "#131517",
  lower: "#0F1011",
  surface: "#16181a",
  surfaceHover: "#1a1d1f",
  text: "#FFFFFF",
  muted: "#B0A99F",
  border: "rgba(255,255,255,0.1)",
  badgeBg: "#14231D",
  badgeText: "#4AE182",
  faqOpen: "#14231D",
  featureText: "#e7e2da",
  ctaBorder: "rgba(255,255,255,0.16)",
  ctaText: "#FFFFFF",
  separator: "rgba(255,255,255,0.1)",
};

const lightPalette: LandingPalette = {
  page: "#F7F8F5",
  header: "#FFFFFF",
  headerText: "#1C2A22",
  headerMuted: "#3F4A43",
  headerBorder: "rgba(28,42,34,0.08)",
  headerControlBg: "#F3F5F1",
  headerControlBorder: "rgba(28,42,34,0.12)",
  upper: "#EEF1EC",
  lower: "#F7F8F5",
  surface: "#FFFFFF",
  surfaceHover: "#F3F5F1",
  text: "#142016",
  muted: "#6B7068",
  border: "rgba(28,42,34,0.1)",
  badgeBg: "#E7F8EE",
  badgeText: "#15803D",
  faqOpen: "#E7F8EE",
  featureText: "#1C2A22",
  ctaBorder: "rgba(28,42,34,0.18)",
  ctaText: "#1C2A22",
  separator: "rgba(28,42,34,0.1)",
};

const LandingThemeContext = createContext<LandingPalette>(darkPalette);

function useLandingTheme() {
  return useContext(LandingThemeContext);
}

export function LandingPage() {
  const { locale } = useLanguage();
  const { resolvedTheme, setTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const t = (es: string, en: string) => (locale === "en" ? en : es);
  const isDark = !mounted || resolvedTheme === "dark";
  const palette = useMemo(
    () => (isDark ? darkPalette : lightPalette),
    [isDark],
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  const nav = [
    ["#funciones", t("Funciones", "Features")],
    ["#precios", t("Precios", "Pricing")],
    ["#recursos", t("Recursos", "Resources")],
  ] as const;

  return (
    <LandingThemeContext.Provider value={palette}>
    <div
        className="min-h-screen overflow-x-clip transition-colors duration-300 selection:bg-[#22C55E] selection:text-[#0F1011]"
        style={{ backgroundColor: palette.page, color: palette.text }}
    >
      <a
        href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-[#22C55E] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#0F1011]"
      >
        {t("Saltar al contenido", "Skip to content")}
      </a>

      <header
          className="sticky top-0 z-40 border-b transition-colors duration-300"
          style={{
            backgroundColor: palette.header,
            borderColor: palette.headerBorder,
          }}
        >
          <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between gap-2 px-4 sm:h-[72px] sm:gap-4 sm:px-8">
            <Link href="/" aria-label="Arreo" className="inline-flex min-w-0 items-center gap-2 sm:gap-2.5">
              <ArreoCowMark className="size-7 shrink-0 text-[#22C55E] sm:size-8" />
              <span className="truncate text-lg font-bold tracking-tight sm:text-xl" style={{ color: GREEN }}>
                Arreo
              </span>
          </Link>

          <nav
              className="hidden items-center gap-8 text-sm font-medium lg:flex xl:gap-10"
              style={{ color: palette.headerMuted }}
            >
              {nav.map(([href, label]) => (
              <a
                key={href}
                href={href}
                  className="transition-colors hover:opacity-100"
                  style={{ color: palette.headerMuted }}
              >
                {label}
              </a>
            ))}
          </nav>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
              <LanguageSwitcher
                className={
                  isDark
                    ? "hidden h-9 border-white/15 bg-white/5 text-white hover:bg-white/10 sm:inline-flex [&_svg]:text-white/70"
                    : "hidden h-9 border-[#1C2A22]/15 bg-[#F3F5F1] text-[#1C2A22] hover:bg-[#E8EBE5] sm:inline-flex [&_svg]:text-[#1C2A22]/70"
                }
              />
            <button
              type="button"
                onClick={() => setTheme(isDark ? "light" : "dark")}
              aria-label={
                isDark
                  ? t("Cambiar a modo claro", "Switch to light mode")
                  : t("Cambiar a modo oscuro", "Switch to dark mode")
              }
              title={
                isDark
                  ? t("Modo claro", "Light mode")
                  : t("Modo oscuro", "Dark mode")
              }
                className="inline-flex size-9 items-center justify-center rounded-lg border transition-colors"
                style={{
                  borderColor: palette.headerControlBorder,
                  backgroundColor: palette.headerControlBg,
                  color: palette.headerText,
                }}
              >
                {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <Link
              href="/signup"
                className="hidden items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold text-white shadow-sm transition-transform hover:scale-[1.02] sm:inline-flex sm:px-4 sm:text-sm"
                style={{ backgroundColor: GREEN }}
            >
                {t("Comenzar Gratis", "Start free")}
                <ArrowRight className="size-4" />
            </Link>
            <button
              type="button"
                className="inline-flex size-9 items-center justify-center rounded-full lg:hidden"
                style={{ color: palette.headerText }}
                aria-label={
                  menuOpen ? t("Cerrar menú", "Close menu") : t("Abrir menú", "Open menu")
                }
              aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav
              className="border-t px-4 py-3 sm:px-5 lg:hidden"
              style={{ borderColor: palette.headerBorder }}
            >
              {nav.map(([href, label]) => (
                <a
                  key={href}
                  href={href}
                  onClick={() => setMenuOpen(false)}
                  className="block py-3 text-sm font-medium"
                  style={{ color: palette.headerText }}
                >
                  {label}
                </a>
              ))}
              <div className="mt-2 flex flex-col gap-3 border-t pt-3 sm:flex-row sm:items-center" style={{ borderColor: palette.headerBorder }}>
                <LanguageSwitcher
                  className={
                    isDark
                      ? "h-9 w-full border-white/15 bg-white/5 text-white hover:bg-white/10 sm:w-auto [&_svg]:text-white/70"
                      : "h-9 w-full border-[#1C2A22]/15 bg-[#F3F5F1] text-[#1C2A22] hover:bg-[#E8EBE5] sm:w-auto [&_svg]:text-[#1C2A22]/70"
                  }
                />
              <Link
                href="/signup"
                onClick={() => setMenuOpen(false)}
                  className="inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-white sm:hidden"
                  style={{ backgroundColor: GREEN }}
              >
                  {t("Comenzar Gratis", "Start free")}
                  <ArrowRight className="size-4" />
              </Link>
            </div>
          </nav>
        )}
      </header>

      <main id="contenido">
          <Hero t={t} />
          <Assistant t={t} />
          <Offline t={t} />
          <Services t={t} />
          <Pricing t={t} />
          <Faq t={t} />
          <Closing t={t} />
        </main>
        <Footer t={t} />
      </div>
    </LandingThemeContext.Provider>
  );
}

function Hero({ t }: { t: (es: string, en: string) => string }) {
  return (
    <section className="relative isolate min-h-[min(100svh,820px)] overflow-hidden">
          <Image
        src={HERO}
        alt={t("Hato caminando en un pastizal al sol", "Herd walking a sunlit pasture")}
        fill
        priority
            sizes="100vw"
        className="-z-10 object-cover object-[center_78%]"
      />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-black/70 via-black/40 to-black/45" />

      <div className="relative mx-auto flex min-h-[min(100svh,820px)] max-w-[1180px] flex-col justify-center gap-8 px-4 py-12 sm:gap-10 sm:px-8 sm:py-16 lg:flex-row lg:items-center lg:justify-between lg:gap-12 lg:py-20">
        <div className="w-full max-w-[640px]">
          <h1 className="text-[clamp(2.25rem,8vw,5.25rem)] leading-[0.95] font-extrabold tracking-[-0.04em] text-white uppercase">
            {t("El control total de tu ganadería", "Total control of your herd")}
              </h1>
          <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap">
                <Link
                  href="/signup"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-white sm:px-6"
              style={{ backgroundColor: GREEN }}
            >
              {t("Comenzar Gratis", "Start free")}
              <ArrowRight className="size-4" />
                </Link>
                <a
              href="#funciones"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-white sm:px-6"
              style={{ backgroundColor: INK }}
                >
              {t("Explorar Funciones", "Explore features")}
              <ArrowRight className="size-4" />
                </a>
              </div>

          <div className="mt-8 sm:mt-10">
            <Separator className="bg-white/25" />
            <div className="mt-5 grid grid-cols-1 gap-4 min-[480px]:grid-cols-3 sm:gap-5">
              {[
                {
                  icon: Sparkles,
                  title: "IA",
                  text: t("Asistente agro 24/7", "24/7 farm assistant"),
                },
                {
                  icon: WifiOff,
                  title: "OFFLINE",
                  text: t("Funciona sin señal", "Works without signal"),
                },
                {
                  icon: Bell,
                  title: t("ALERTAS", "ALERTS"),
                  text: t("Notificaciones de actividad", "Activity notifications"),
                },
              ].map(({ icon: Icon, title, text }) => (
                <div
                  key={title}
                  className="flex items-center justify-start gap-3 text-left"
                >
                  <Icon className="size-5 shrink-0 text-white" />
                  <div className="min-w-0 text-left">
                    <p className="text-sm font-bold tracking-wide uppercase text-white">
                      {title}
                    </p>
                    <p className="text-[10px] leading-snug tracking-[0.12em] break-words uppercase text-white">
                      {text}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <PhoneMock t={t} />
      </div>
    </section>
  );
}

function PhoneMock({ t }: { t: (es: string, en: string) => string }) {
  return (
    <div
      className="relative mx-auto aspect-[9/19.5] h-[420px] w-auto shrink-0 drop-shadow-2xl sm:h-[500px] lg:h-[560px]"
      aria-label={t(
        "Vista previa de Arreo en un iPhone",
        "Arreo preview on an iPhone",
      )}
    >
      {/* Marco tipo iPhone: la foto llena la pantalla con object-cover */}
      <div className="absolute inset-0 rounded-[2.75rem] bg-[#1a1a1c] p-[9px] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.55)] ring-1 ring-white/15">
        <div className="relative h-full w-full overflow-hidden rounded-[2.15rem] bg-black">
          <div className="absolute top-0 left-1/2 z-10 h-[26px] w-[100px] -translate-x-1/2 rounded-b-[14px] bg-[#1a1a1c]" />
          <Image
            src={MOBILE_APP_PREVIEW}
            alt={t(
              "Panel de Arreo en el celular",
              "Arreo dashboard on mobile",
            )}
            fill
            sizes="(min-width: 1024px) 280px, (min-width: 640px) 250px, 210px"
            className="object-cover object-top"
            priority
          />
              </div>
            </div>
    </div>
  );
}

function Badge({ children }: { children: string }) {
  const theme = useLandingTheme();
  return (
    <span
      className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium"
      style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
    >
      <Sparkles className="size-3.5" />
      {children}
                </span>
  );
}

function Assistant({ t }: { t: (es: string, en: string) => string }) {
  const theme = useLandingTheme();
  const points = [
    t(
      "Respuestas instantáneas sobre sanidad, reproducción y nutrición",
      "Instant answers on health, reproduction and nutrition",
    ),
    t(
      "Análisis inteligente basado en los datos de tu establecimiento",
      "Smart analysis based on your farm data",
    ),
    t(
      "Recomendaciones personalizadas para optimizar tu producción",
      "Personalized recommendations to improve production",
    ),
    t(
      "Disponible 24/7 desde la app o el navegador",
      "Available 24/7 from the app or the browser",
    ),
  ];

  return (
    <section
      id="funciones"
      className="scroll-mt-24 transition-colors duration-300"
      style={{ backgroundColor: theme.lower }}
    >
      <div className="mx-auto grid max-w-[1180px] items-center gap-8 px-4 py-12 sm:gap-10 sm:px-8 sm:py-16 lg:grid-cols-2 lg:py-20">
        <div className="min-w-0">
          <Badge>{t("Inteligencia Artificial", "Artificial intelligence")}</Badge>
          <h2
            className="mt-5 max-w-md text-[1.75rem] leading-tight font-bold tracking-tight sm:text-3xl lg:text-4xl"
            style={{ color: theme.text }}
          >
            {t(
              "Tu asistente ganadero con Inteligencia Artificial (IA)",
              "Your livestock assistant with artificial intelligence",
            )}
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed" style={{ color: theme.muted }}>
            {t(
              "Consultá cualquier duda sobre tu rodeo con nuestro chat de Inteligencia Artificial especializado. La IA analiza tus datos y te da respuestas precisas al instante.",
              "Ask anything about your herd in a specialized AI chat. It reads your data and answers right away.",
            )}
          </p>
          <ul className="mt-6 space-y-3">
            {points.map((point) => (
              <li key={point} className="flex items-start gap-3 text-sm">
                <span
                  className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full"
                  style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
                >
                  <Check className="size-3" />
                  </span>
                <span style={{ color: theme.muted }}>{point}</span>
              </li>
            ))}
          </ul>
          <Link
            href="/signup"
            className="mt-8 inline-flex rounded-lg px-5 py-2.5 text-sm font-semibold text-white"
            style={{ backgroundColor: GREEN }}
          >
            {t("Probar el Chat IA", "Try the AI chat")}
          </Link>
                </div>
        <div className="relative aspect-[16/11] w-full overflow-hidden rounded-2xl">
          <Image
            src={ASSISTANT}
            alt={t("Vacas en el potrero", "Cattle in the pasture")}
            fill
            sizes="(min-width: 1024px) 540px, 100vw"
            className="object-cover"
          />
              </div>
          </div>
        </section>
  );
}

function Offline({ t }: { t: (es: string, en: string) => string }) {
  const theme = useLandingTheme();
  const cards = [
    {
      icon: WifiOff,
      title: t("Sin conexión", "No connection"),
      text: t(
        "Registrá animales, movimientos y vacunaciones sin necesidad de internet.",
        "Record animals, movements and vaccinations without internet.",
                ),
              },
              {
      icon: Leaf,
      title: t("Modo Campo", "Field mode"),
      text: t(
        "Diseñado para zonas rurales con cobertura limitada o inexistente.",
        "Built for rural areas with little or no coverage.",
      ),
    },
    {
      icon: RefreshCw,
      title: t("Sincronización automática", "Automatic sync"),
      text: t(
        "Todos tus datos se sincronizan automáticamente cuando recuperás la conexión.",
        "Your data syncs automatically when you are back online.",
                ),
              },
              {
      icon: ShieldCheck,
      title: t("Datos seguros", "Safe data"),
      text: t(
        "Tu información se almacena localmente y se respalda en la nube al sincronizar.",
        "Information stays on the device and backs up to the cloud when you sync.",
      ),
    },
  ];

  return (
    <section className="transition-colors duration-300" style={{ backgroundColor: theme.upper }}>
      <div className="mx-auto max-w-[1180px] px-4 py-12 sm:px-8 sm:py-16 lg:py-20">
        <div className="text-center">
          <span
            className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium"
            style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
          >
            <WifiOff className="size-3.5" />
            {t("Funciona sin conexión", "Works offline")}
              </span>
          <h2
            className="mt-5 text-[1.75rem] leading-tight font-bold tracking-tight sm:text-3xl lg:text-4xl"
            style={{ color: theme.text }}
          >
            {t("Sin señal? No hay problema", "No signal? No problem")}
              </h2>
          <p
            className="mx-auto mt-3 max-w-xl px-1 text-sm leading-relaxed"
            style={{ color: theme.muted }}
          >
            {t(
              "Arreo funciona incluso cuando no tenés internet. Registrá datos en el campo y se sincroniza automáticamente cuando volvés a conectarte.",
              "Arreo keeps working without internet. Record data in the field and it syncs when you reconnect.",
              )}
            </p>
          </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map(({ icon: Icon, title, text }) => (
            <div
              key={title}
              className="flex h-full flex-col items-center rounded-2xl border px-5 py-6 text-center transition-colors"
              style={{
                borderColor: theme.border,
                backgroundColor: theme.surface,
              }}
            >
              <span
                className="grid size-9 place-items-center rounded-full"
                style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
              >
                <Icon className="size-4" />
              </span>
              <h3 className="mt-4 text-sm font-semibold" style={{ color: theme.text }}>
                {title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed" style={{ color: theme.muted }}>
                {text}
              </p>
            </div>
          ))}
                </div>
      </div>
    </section>
  );
}

function Services({ t }: { t: (es: string, en: string) => string }) {
  const theme = useLandingTheme();
  const items = [
    {
      id: "animales",
      index: "01",
      title: t("Gestión de Animales", "Animal management"),
      body: t(
        "Identificación, raza, peso y movimientos de cada animal en un solo lugar. El historial del hato queda ordenado para decidir con datos, no con memoria.",
        "Identification, breed, weight and movements for every animal in one place.",
      ),
    },
    {
      id: "corrales",
      index: "02",
      title: t("Gestión de Corrales", "Pen management"),
      body: t(
        "Organizá el establecimiento por corrales, capacidad y ocupación. Sabé dónde está cada lote y cómo se mueve el rodeo dentro de la finca.",
        "Organize the farm by pen, capacity and occupancy. Know where each group is.",
      ),
    },
    {
      id: "ia",
      index: "03",
      title: t("Optimización con Inteligencia Artificial (IA)", "Optimization with AI"),
      body: t(
        "El asistente lee los registros de tu granja y responde sobre sanidad, reproducción y producción cuando lo necesitás.",
        "The assistant reads your farm records and answers on health, reproduction and production.",
      ),
    },
    {
      id: "salud",
      index: "04",
      title: t("Vacunación y Salud", "Vaccination and health"),
      body: t(
        "Calendario de vacunas, tratamientos y actividades sanitarias, con seguimiento aunque estés sin señal.",
        "Vaccine schedules, treatments and health activities, even while offline.",
      ),
    },
    {
      id: "finanzas",
      index: "05",
      title: t("Finanzas Ganaderas", "Herd finances"),
      body: t(
        "Compras, ventas y costos del rodeo para ver cómo rinde la operación sin planillas sueltas.",
        "Purchases, sales and herd costs without scattered spreadsheets.",
      ),
    },
  ];

                  return (
    <section className="transition-colors duration-300" style={{ backgroundColor: theme.lower }}>
      <div className="mx-auto max-w-[860px] px-4 py-12 sm:px-8 sm:py-16 lg:py-20">
        <div className="text-center">
          <p className="text-sm font-medium" style={{ color: GREEN }}>
            {t("Nuestros servicios", "Our services")}
          </p>
          <h2
            className="mx-auto mt-4 max-w-2xl text-[1.75rem] leading-tight font-bold tracking-tight sm:text-3xl lg:text-4xl"
            style={{ color: theme.text }}
          >
            {t(
              "Transformando la ganadería, una solución a la vez",
              "Changing livestock work, one solution at a time",
            )}
          </h2>
          <p
            className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed"
            style={{ color: theme.muted }}
          >
            {t(
              "Una plataforma completa que reemplaza planillas, cuadernos y sistemas desconectados por una aplicación con múltiples funciones para administrar todo tu ganado al alcance de tu mano.",
              "One platform that replaces spreadsheets, notebooks and disconnected systems with the tools to run your herd.",
            )}
          </p>
                </div>

        <Accordion defaultValue={["corrales"]} className="mt-10 w-full">
          {items.map((item) => (
            <AccordionItem
              key={item.id}
              value={item.id}
              className="border-b"
              style={{ borderColor: theme.border }}
            >
              <AccordionTrigger
                className="group/accordion-trigger gap-3 py-4 text-left text-sm hover:no-underline sm:py-5 sm:text-base lg:text-lg [&_[data-slot=accordion-trigger-icon]]:hidden"
                style={{ color: theme.text }}
              >
                <span className="flex min-w-0 flex-1 items-baseline gap-2 sm:gap-3">
                  <span
                    className="shrink-0 text-sm font-medium group-aria-expanded/accordion-trigger:text-[#22C55E]"
                    style={{ color: theme.muted }}
                  >
                    {item.index}
                              </span>
                  <span className="min-w-0 font-semibold break-words group-aria-expanded/accordion-trigger:text-[#22C55E]">
                    {item.title}
                          </span>
                              </span>
                <span className="ml-2 shrink-0 text-xl font-light opacity-70 group-aria-expanded/accordion-trigger:hidden group-aria-expanded/accordion-trigger:text-[#22C55E] sm:ml-4">
                  +
                </span>
                <span className="ml-2 hidden shrink-0 text-xl font-light text-[#22C55E] group-aria-expanded/accordion-trigger:inline sm:ml-4">
                  −
                </span>
              </AccordionTrigger>
              <AccordionContent className="pb-6">
                <p className="text-sm leading-relaxed" style={{ color: theme.muted }}>
                  {item.body}
                </p>
                <div className="relative mt-5 aspect-[16/10] overflow-hidden rounded-xl sm:aspect-[16/7] sm:rounded-2xl">
                  <Image
                    src={SERVICE}
                    alt={t("Ganado en el potrero", "Cattle in the pasture")}
                    fill
                    sizes="(min-width: 1024px) 860px, 100vw"
                    className="object-cover"
                  />
                            </div>
              </AccordionContent>
            </AccordionItem>
                          ))}
        </Accordion>
                        </div>
    </section>
  );
}

type Plan = {
  name: string;
  price: string;
  period?: string;
  trial?: boolean;
  cta: string;
  href: string;
  highlight?: boolean;
  features: { label: string; included: boolean }[];
};

function Pricing({ t }: { t: (es: string, en: string) => string }) {
  const trial = t("14 días gratis", "14 days free");
  const choose = t("Elegir Plan", "Choose plan");
  const plans: Plan[] = [
    {
      name: t("Gratis", "Free"),
      price: "$0",
      cta: t("Comenzar Gratis", "Start free"),
      href: "/signup",
      features: [
        { label: t("Hasta 50 animales", "Up to 50 animals"), included: true },
        { label: t("Chat IA (20 mensajes/mes)", "AI chat (20 messages/month)"), included: true },
        { label: t("Funciones básicas", "Basic features"), included: true },
        { label: t("Soporte prioritario", "Priority support"), included: false },
      ],
    },
    {
      name: "Personal",
      price: "$19.99",
      period: t("/mes", "/mo"),
      trial: true,
      cta: choose,
      href: "/signup",
      features: [
        { label: t("Hasta 125 animales", "Up to 125 animals"), included: true },
        { label: t("Chat IA (20 mensajes/mes)", "AI chat (20 messages/month)"), included: true },
        { label: t("Soporte por email", "Email support"), included: true },
        { label: t("Soporte prioritario", "Priority support"), included: false },
      ],
    },
    {
      name: "Advanced",
      price: "$34.99",
      period: t("/mes", "/mo"),
      trial: true,
      cta: choose,
      href: "/signup",
      features: [
        { label: t("Hasta 250 animales", "Up to 250 animals"), included: true },
        { label: t("Chat IA ilimitado", "Unlimited AI chat"), included: true },
        { label: t("Soporte por email", "Email support"), included: true },
        { label: t("Soporte prioritario", "Priority support"), included: false },
      ],
    },
    {
      name: "Producer",
      price: "$19.99",
      period: t("/mes", "/mo"),
      trial: true,
      highlight: true,
      cta: choose,
      href: "/signup",
      features: [
        { label: t("Hasta 500 animales", "Up to 500 animals"), included: true },
        { label: t("Chat IA ilimitado", "Unlimited AI chat"), included: true },
        { label: t("Soporte prioritario", "Priority support"), included: true },
      ],
    },
    {
      name: "Herd",
      price: "$89.99",
      period: t("/mes", "/mo"),
      trial: true,
      cta: choose,
      href: "/signup",
      features: [
        { label: t("Hasta 1,500 animales", "Up to 1,500 animals"), included: true },
        { label: t("Chat IA ilimitado", "Unlimited AI chat"), included: true },
        { label: t("Soporte prioritario", "Priority support"), included: true },
      ],
    },
    {
      name: "Corporate",
      price: t("Contactanos", "Contact us"),
      cta: t("Contactar Ventas", "Contact sales"),
      href: "#contacto",
      features: [
        { label: t("Animales ilimitados", "Unlimited animals"), included: true },
        { label: t("Chat IA ilimitado", "Unlimited AI chat"), included: true },
        { label: t("Soporte 24/7", "24/7 support"), included: true },
      ],
    },
  ];

  const [first, second, ...rest] = plans;

  const theme = useLandingTheme();

  return (
    <section
      id="precios"
      className="scroll-mt-24 transition-colors duration-300"
      style={{ backgroundColor: theme.lower }}
    >
      <div className="mx-auto max-w-[1180px] px-4 py-12 sm:px-8 sm:py-16 lg:py-20">
        <h2
          className="text-center text-[1.75rem] leading-tight font-bold tracking-tight sm:text-3xl lg:text-4xl"
          style={{ color: theme.text }}
        >
          {t("Planes que se adaptan a tu operación", "Plans that fit your operation")}
        </h2>
        <div className="mt-8 grid gap-4 sm:mt-10 md:grid-cols-2">
          <PlanCard plan={first} trialLabel={trial} />
          <PlanCard plan={second} trialLabel={trial} />
                          </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {rest.map((plan) => (
            <PlanCard key={plan.name} plan={plan} trialLabel={trial} />
                      ))}
                    </div>
                </div>
    </section>
  );
}

function PlanCard({ plan, trialLabel }: { plan: Plan; trialLabel: string }) {
  const theme = useLandingTheme();
  return (
    <article
      className="flex h-full flex-col rounded-2xl border p-5 transition-colors"
      style={{ borderColor: theme.border, backgroundColor: theme.surface }}
    >
      <p className="text-sm" style={{ color: theme.muted }}>
        {plan.name}
      </p>
      <p className="mt-2 text-3xl font-bold tracking-tight" style={{ color: theme.text }}>
        {plan.price}
        {plan.period && (
          <span className="ml-1 text-sm font-medium" style={{ color: theme.muted }}>
            {plan.period}
          </span>
        )}
      </p>
      {plan.trial && (
        <p className="mt-1 text-xs font-medium" style={{ color: GREEN }}>
          {trialLabel}
        </p>
      )}
      <ul className="mt-4 flex-1 space-y-2 text-sm">
        {plan.features.map((feature) => (
          <li key={feature.label} className="flex items-start gap-2">
            {feature.included ? (
              <Check className="mt-0.5 size-4 shrink-0" style={{ color: GREEN }} />
            ) : (
              <X className="mt-0.5 size-4 shrink-0 opacity-35" style={{ color: theme.muted }} />
            )}
            <span style={{ color: feature.included ? theme.featureText : theme.muted }}>
              {feature.label}
            </span>
          </li>
        ))}
      </ul>
            <Link
        href={plan.href}
        className="mt-6 inline-flex items-center justify-center rounded-full border px-4 py-2.5 text-sm font-semibold"
        style={
          plan.highlight
            ? { backgroundColor: GREEN, borderColor: GREEN, color: "#fff" }
            : { borderColor: theme.ctaBorder, color: theme.ctaText }
        }
      >
        {plan.cta}
            </Link>
    </article>
  );
}

function Faq({ t }: { t: (es: string, en: string) => string }) {
  const items = [
    {
      id: "que-es",
      q: t("¿Qué es Arreo y para qué está diseñado?", "What is Arreo and what is it for?"),
      a: t(
        "Arreo es una plataforma digital de gestión ganadera diseñada para productores, cabañas y estancias de cualquier tamaño. Permite controlar animales, corrales, reproducción, vacunación y finanzas desde cualquier dispositivo.",
        "Arreo is a livestock platform for producers and ranches of any size. It covers animals, pens, reproduction, vaccination and finances from any device.",
      ),
    },
    {
      id: "offline",
      q: t("¿Puedo usarlo sin internet?", "Can I use it without internet?"),
      a: t(
        "Sí. Después de iniciar sesión con conexión, podés registrar información en el campo. Los cambios se sincronizan cuando vuelve la señal.",
        "Yes. After you sign in online, you can record information in the field. Changes sync when the signal returns.",
      ),
    },
    {
      id: "empezar",
      q: t("¿Cómo empiezo a registrar mi ganado?", "How do I start recording my cattle?"),
      a: t(
        "Creá una cuenta, configurá la finca y los corrales, y cargá los primeros animales. Desde ahí sumás pesajes, vacunas y actividades.",
        "Create an account, set up the farm and pens, and add the first animals. Then record weights, vaccines and activities.",
      ),
    },
    {
      id: "celular",
      q: t("¿Funciona en el celular?", "Does it work on a phone?"),
      a: t(
        "Sí. Arreo se usa desde el navegador en el celular, la tablet o la computadora, y se puede instalar en la pantalla de inicio.",
        "Yes. Use Arreo in the browser on a phone, tablet or computer, and add it to your home screen.",
      ),
    },
    {
      id: "planes",
      q: t("¿Dónde veo los planes?", "Where do I see the plans?"),
      a: t(
        "Los planes están en esta página y, con la cuenta creada, también en la sección de suscripción de la aplicación.",
        "Plans are on this page and, once you have an account, in the app subscription section.",
      ),
    },
  ];

  const theme = useLandingTheme();
  const [openFaqs, setOpenFaqs] = useState<string[]>(["que-es"]);

  return (
        <section
      id="recursos"
      className="scroll-mt-24 transition-colors duration-300"
      style={{ backgroundColor: theme.lower }}
    >
      <div className="mx-auto grid max-w-[1180px] gap-8 px-4 py-12 sm:gap-10 sm:px-8 sm:py-16 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:gap-16 lg:py-20">
        <div className="min-w-0">
          <p className="text-sm font-medium" style={{ color: GREEN }}>
            FAQ&apos;s
          </p>
          <h2
            className="mt-3 text-[1.75rem] leading-tight font-bold tracking-tight sm:text-3xl lg:text-4xl"
            style={{ color: theme.text }}
          >
            {t("Preguntas Frecuentes", "Frequently asked questions")}
                </h2>
          <p className="mt-4 text-sm leading-relaxed" style={{ color: theme.muted }}>
                {t(
              "Ofrecemos un rango de funcionalidades para satisfacer las necesidades de la ganadería moderna.",
              "A range of tools for the way modern livestock operations work.",
                )}
              </p>
            </div>
        <Accordion
          value={openFaqs}
          onValueChange={setOpenFaqs}
          className="min-w-0"
        >
          {items.map((item, index) => {
            const isOpen = openFaqs.includes(item.id);
            return (
              <AccordionItem
                key={item.id}
                value={item.id}
                className={`border-0 ${isOpen ? "rounded-2xl" : ""}`}
                style={isOpen ? { backgroundColor: theme.faqOpen } : undefined}
              >
                {index > 0 && !isOpen && !openFaqs.includes(items[index - 1]?.id) && (
                  <Separator style={{ backgroundColor: theme.separator }} />
                )}
                <AccordionTrigger
                  className="gap-3 px-3 py-4 text-left text-sm font-medium hover:no-underline sm:px-5 sm:py-5 sm:text-base [&_[data-slot=accordion-trigger-icon]]:hidden"
                  style={{ color: isOpen ? GREEN : theme.text }}
                >
                  <span className="min-w-0 flex-1 break-words">{item.q}</span>
                  <span
                    className="ml-2 shrink-0 text-xl font-light sm:ml-4"
                    style={{ color: isOpen ? GREEN : theme.text, opacity: isOpen ? 1 : 0.7 }}
                  >
                    {isOpen ? "−" : "+"}
                  </span>
                </AccordionTrigger>
                <AccordionContent
                  className="px-3 pb-5 text-sm leading-relaxed sm:px-5"
                  style={{ color: theme.text }}
                >
                  {item.a}
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
          </div>
        </section>
  );
}

function EmailCapture({
  placeholder,
  action,
}: {
  placeholder: string;
  action: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const query = email.trim() ? `?email=${encodeURIComponent(email.trim())}` : "";
    router.push(`/signup${query}`);
  };

  return (
    <form
      onSubmit={submit}
      className="flex w-full max-w-xl flex-col gap-2 rounded-3xl bg-white p-1.5 shadow-lg sm:flex-row sm:items-center sm:rounded-full sm:gap-0"
    >
      <input
        type="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder={placeholder}
        className="h-11 min-w-0 flex-1 rounded-full bg-transparent px-4 text-sm text-[#181A1B] outline-none placeholder:text-[#8a837a]"
      />
      <button
        type="submit"
        className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-[#22C55E] px-5 text-sm font-semibold text-white sm:w-auto"
      >
        {action}
        <ArrowRight className="size-4" />
      </button>
    </form>
  );
}

function Closing({ t }: { t: (es: string, en: string) => string }) {
  return (
    <section className="relative isolate overflow-hidden">
      <Image
        src={CTA}
        alt={t("Rodeo en una ladera verde", "Herd on a green hillside")}
        fill
        sizes="100vw"
        className="object-cover"
      />
      <div className="absolute inset-0 bg-black/40" />
      <div className="relative mx-auto flex min-h-[300px] max-w-3xl flex-col items-center justify-center px-4 py-14 text-center sm:min-h-[340px] sm:px-8 sm:py-20">
        <h2 className="text-[1.75rem] leading-tight font-medium tracking-tight text-white sm:text-4xl lg:text-5xl">
          {t("Empezá hoy y llevá tu ganadería al siguiente nivel", "Start today and take your herd to the next level")}
            </h2>
        <p className="mt-3 max-w-xl text-sm text-white/85 sm:text-base">
              {t(
            "Optimizá tu producción con Arreo. Sin instalaciones ni complicaciones.",
            "Improve production with Arreo. No install, no complications.",
              )}
            </p>
        <div className="mt-6 w-full max-w-xl">
          <EmailCapture
            placeholder="tu@email.com"
            action={t("Crear cuenta", "Create account")}
          />
          </div>
      </div>
    </section>
  );
}

function Footer({ t }: { t: (es: string, en: string) => string }) {
  const theme = useLandingTheme();
  const columns = [
    {
      title: t("EMPRESA", "COMPANY"),
      links: [
        [t("Sobre nosotros", "About"), "#funciones"],
        [t("Blog", "Blog"), "#recursos"],
        [t("Contacto", "Contact"), "#contacto"],
      ],
    },
    {
      title: t("PRODUCTO", "PRODUCT"),
      links: [
        [t("Funciones", "Features"), "#funciones"],
        [t("Precios", "Pricing"), "#precios"],
        [t("Demo", "Demo"), "/signup"],
      ],
    },
    {
      title: "LEGAL",
      links: [
        [t("Términos de Servicio", "Terms of service"), "/signup"],
        [t("Política de Privacidad", "Privacy policy"), "/signup"],
      ],
    },
    {
      title: t("SOPORTE", "SUPPORT"),
      links: [
        [t("Centro de Ayuda", "Help center"), "#recursos"],
        ["FAQ", "#recursos"],
        [t("Contactar Soporte", "Contact support"), "#contacto"],
      ],
    },
  ] as const;

  return (
    <footer
      id="contacto"
      className="transition-colors duration-300"
      style={{ backgroundColor: theme.lower, color: theme.text }}
    >
      <div className="mx-auto max-w-[1180px] px-4 py-12 sm:px-8 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_2fr]">
          <div>
            <div className="inline-flex items-center gap-2.5">
              <ArreoCowMark className="size-8 text-[#22C55E]" />
              <span className="text-xl font-bold" style={{ color: GREEN }}>
                Arreo
                </span>
          </div>
            <p className="mt-4 max-w-xs text-sm leading-relaxed" style={{ color: theme.text }}>
              {t(
                "Gestión ganadera para productores y estancias. Hecho para el campo, con o sin señal.",
                "Herd management for producers and ranches. Built for the field, online or offline.",
              )}
            </p>
            <div className="mt-5 flex items-center gap-3">
              {[
                {
                  label: "Facebook",
                  href: "https://facebook.com",
                  path: "M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z",
                },
                {
                  label: "X",
                  href: "https://x.com",
                  path: "M4 4l7.3 9.3L4.2 20H7l5.1-5.7L16.8 20H20l-7.5-9.6L19.6 4H17l-4.7 5.2L7.4 4z",
                },
                {
                  label: "Instagram",
                  href: "https://instagram.com",
                  path: "M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zm5 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm6.5-.9a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2z",
                },
                {
                  label: "LinkedIn",
                  href: "https://linkedin.com",
                  path: "M6.5 9H3v12h3.5V9zM4.8 3.5A2 2 0 1 0 4.8 7.5 2 2 0 0 0 4.8 3.5zM21 21h-3.5v-6.2c0-1.7-.7-2.4-1.9-2.4s-2.1.9-2.1 2.5V21H10V9h3.3v1.6c.7-1.1 1.9-1.9 3.5-1.9 2.5 0 4.2 1.6 4.2 5.1V21z",
                },
              ].map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={social.label}
                  className="inline-flex size-10 items-center justify-center rounded-full border border-[#22C55E] text-[#22C55E] transition-colors hover:bg-[#22C55E]/10"
                >
                  <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden="true">
                    <path d={social.path} />
                  </svg>
                </a>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4 sm:gap-8">
            {columns.map((column) => (
              <div key={column.title} className="min-w-0">
                <p className="text-xs font-semibold tracking-wide" style={{ color: GREEN }}>
                  {column.title}
                </p>
                <ul className="mt-4 space-y-2 text-sm" style={{ color: theme.text }}>
                  {column.links.map(([label, href]) => (
                    <li key={label}>
                      <a href={href} className="break-words transition-colors hover:opacity-80" style={{ color: theme.text }}>
                        {label}
                      </a>
                    </li>
                  ))}
                </ul>
          </div>
            ))}
          </div>
        </div>

        <Separator className="my-10 sm:my-12" style={{ backgroundColor: theme.separator }} />

        <div className="grid gap-8 sm:gap-10 md:grid-cols-2 lg:grid-cols-[1.1fr_1fr_1fr]">
          <div className="min-w-0 md:col-span-2 lg:col-span-1">
            <h3 className="text-2xl font-medium sm:text-3xl" style={{ color: theme.text }}>
              {t("Contactanos!", "Contact us!")}
            </h3>
            <p className="mt-3 max-w-xs text-sm leading-relaxed" style={{ color: theme.text }}>
              {t(
                "¿Tenés alguna pregunta o necesitás asistencia? Estamos para ayudarte.",
                "Have a question or need a hand? We are here to help.",
              )}
            </p>
            <form
              className="mt-5 flex max-w-sm flex-col gap-2 rounded-3xl bg-[#e7e2da] p-1 sm:flex-row sm:items-center sm:rounded-full sm:gap-0"
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                const email = String(data.get("email") ?? "");
                window.location.href = `mailto:arreo@gmail.com?subject=Contacto%20Arreo&body=${encodeURIComponent(email)}`;
              }}
            >
              <input
                name="email"
                type="email"
                required
                placeholder={t("Ingresa tu email", "Enter your email")}
                className="h-10 min-w-0 flex-1 rounded-full bg-transparent px-4 text-sm text-[#181A1B] outline-none placeholder:text-[#6b6560]"
              />
              <button
                type="submit"
                className="h-10 w-full rounded-full px-5 text-sm font-semibold text-white sm:w-auto"
                style={{ backgroundColor: INK }}
              >
                {t("Enviar", "Send")}
              </button>
            </form>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide" style={{ color: GREEN }}>
              {t("DIRECCIÓN", "ADDRESS")}
            </p>
            <p className="mt-3 text-sm leading-relaxed break-words" style={{ color: theme.text }}>
              1901 Thornridge Cir.
              <br />
              Shiloh, Hawaii 81063
            </p>
          </div>
          <div className="space-y-6 min-w-0">
            <div>
              <p className="text-xs font-semibold tracking-wide" style={{ color: GREEN }}>
                {t("TELÉFONO", "PHONE")}
              </p>
              <p className="mt-3 text-sm" style={{ color: theme.text }}>
                (+591) 71767003
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wide" style={{ color: GREEN }}>
                EMAIL
              </p>
              <a
                href="mailto:arreo@gmail.com"
                className="mt-3 block text-sm break-all transition-colors hover:opacity-80"
                style={{ color: theme.text }}
              >
                arreo@gmail.com
          </a>
        </div>
          </div>
        </div>

        <Separator className="mt-12" style={{ backgroundColor: theme.separator }} />
        <p className="py-6 text-center text-xs" style={{ color: theme.muted }}>
          © Copyright {new Date().getFullYear()}, All Rights Reserved
        </p>
    </div>
    </footer>
  );
}
