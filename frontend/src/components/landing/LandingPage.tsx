"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Check,
  ChevronDown,
  CircleCheck,
  ClipboardList,
  CloudCheck,
  HeartPulse,
  Leaf,
  Menu,
  Moon,
  MoveUpRight,
  ShieldCheck,
  Sparkles,
  Sprout,
  Sun,
  WifiOff,
  X,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageProvider";
import { useTheme } from "@/lib/theme/ThemeProvider";
import { ArreoLogo } from "@/components/ui/ArreoLogo";

const TAB_CYCLE_MS = 6000;

export function LandingPage() {
  const { locale, setLocale } = useLanguage();
  const { resolvedTheme, setTheme } = useTheme();
  const t = (es: string, en: string) => (locale === "en" ? en : es);

  const [menuOpen, setMenuOpen] = useState(false);
  const [tab, setTab] = useState(0);
  const [autoCycle, setAutoCycle] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [mounted, setMounted] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const isDark = mounted && resolvedTheme === "dark";

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(
        docHeight > 0 ? Math.min(100, Math.max(0, (y / docHeight) * 100)) : 0,
      );
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const elements = Array.from(
      root.querySelectorAll<HTMLElement>("[data-reveal]"),
    );
    if (typeof IntersectionObserver === "undefined") {
      elements.forEach((el) => el.setAttribute("data-visible", "true"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.setAttribute("data-visible", "true");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -36px 0px" },
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 1024) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!autoCycle) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setTab((prev) => (prev + 1) % 3);
    }, TAB_CYCLE_MS);
    return () => window.clearInterval(timer);
  }, [autoCycle]);

  const handleSelectTab = (index: number) => {
    setTab(index);
    setAutoCycle(false);
  };

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  const features = [
    {
      icon: ClipboardList,
      title: t("Cada animal, su historia.", "Every animal has a story."),
      text: t(
        "Identificación, pesajes, raza y movimientos. La información de tu hato, organizada y a mano.",
        "Identification, weights, breed and movements. Your herd information, organized and close at hand.",
      ),
    },
    {
      icon: HeartPulse,
      title: t("El cuidado va primero.", "Care comes first."),
      text: t(
        "Registra vacunas, tratamientos y actividades para dar seguimiento a la salud de tus animales.",
        "Record vaccines, treatments and activities to keep track of your animals’ health.",
      ),
    },
    {
      icon: BarChart3,
      title: t("Tus números, más claros.", "Make sense of your numbers."),
      text: t(
        "Revisa compras, ventas y reportes de tu granja para decidir con información, no con suposiciones.",
        "Review your farm’s purchases, sales and reports to make informed decisions.",
      ),
    },
    {
      icon: Sparkles,
      title: t("Una mano inteligente.", "A little intelligent help."),
      text: t(
        "Consulta al asistente sobre los datos de tu granja usando tus propias palabras.",
        "Ask the assistant about your farm data in your own words.",
      ),
    },
  ];

  const tabs = [
    t("Vista general", "Overview"),
    t("Control del hato", "Herd management"),
    t("Actividades", "Activities"),
  ];

  const chartData = [
    { height: 35, month: "May", weight: "298 kg" },
    { height: 44, month: "Jun", weight: "308 kg" },
    { height: 48, month: "Jul", weight: "315 kg" },
    { height: 62, month: "Ago", weight: "326 kg" },
    { height: 72, month: "Sep", weight: "334 kg" },
    { height: 88, month: "Oct", weight: "342 kg" },
  ];

  const faqs = [
    [
      t("¿Puedo usar Arreo sin internet?", "Can I use Arreo without internet?"),
      t(
        "Sí. Abre e inicia sesión con conexión primero. Después puedes registrar información en el campo; los cambios pendientes se sincronizan cuando vuelves a tener señal.",
        "Yes. Open the app and sign in while connected first. Then you can record information in the field; pending changes sync when your connection returns.",
      ),
    ],
    [
      t(
        "¿Cómo empiezo a registrar mi ganado?",
        "How do I start recording my cattle?",
      ),
      t(
        "Crea una cuenta, configura tu granja y sus corrales, y registra tus primeros animales. Desde ahí puedes añadir pesajes, actividades e información de salud.",
        "Create an account, set up your farm and pens, and register your first animals. From there you can add weights, activities and health information.",
      ),
    ],
    [
      t("¿Puedo usarlo desde mi celular?", "Can I use it on my phone?"),
      t(
        "Sí. Arreo se adapta al celular, la tablet y la computadora. Puedes acceder desde el navegador y añadir la aplicación a tu pantalla de inicio.",
        "Yes. Arreo adapts to phones, tablets and computers. You can access it in your browser and add the app to your home screen.",
      ),
    ],
    [
      t("¿Dónde puedo consultar los planes?", "Where can I find the plans?"),
      t(
        "Después de crear tu cuenta, encontrarás los planes y sus funciones en la sección de suscripción de la aplicación.",
        "After creating your account, you can find the plans and their features in the app’s subscription section.",
      ),
    ],
  ];

  const revealClass =
    "opacity-0 translate-y-6 transition-all duration-700 ease-out data-[visible=true]:opacity-100 data-[visible=true]:translate-y-0 motion-reduce:opacity-100 motion-reduce:translate-y-0";

  return (
    <div
      ref={rootRef}
      className="min-h-screen overflow-x-clip bg-[#f8f8f2] text-[#20382b] transition-colors duration-300 selection:bg-[#d9ed94] selection:text-[#1c3123] dark:bg-[#0b130e] dark:text-[#ecf2e6]"
    >
      <a
        href="#contenido"
        className="fixed -top-24 left-5 z-50 rounded-lg bg-[#d9ed94] px-4 py-3 text-sm font-semibold text-[#1c3123] shadow-lg transition-all focus:top-3"
      >
        {t("Saltar al contenido", "Skip to content")}
      </a>

      {/* Sticky Header */}
      <header
        className={`sticky top-0 z-40 border-b transition-all duration-300 ${
          scrolled
            ? "border-[#20382b]/10 bg-[#f8f8f2]/95 shadow-sm backdrop-blur-xl dark:border-[#d9ed94]/10 dark:bg-[#0b130e]/95"
            : "border-[#20382b]/5 bg-[#f8f8f2]/85 backdrop-blur-md dark:border-white/5 dark:bg-[#0b130e]/80"
        }`}
      >
        {/* Scroll Progress Bar */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] origin-left bg-gradient-to-r from-[#587848] via-[#8db45d] to-[#d9ed94] transition-transform duration-150 ease-out"
          style={{ transform: `scaleX(${scrollProgress / 100})` }}
          aria-hidden="true"
        />

        <div
          className={`mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 transition-all duration-300 sm:px-6 lg:px-12 ${
            scrolled ? "h-16 sm:h-[72px]" : "h-[72px] sm:h-20"
          }`}
        >
          <Link
            href="/"
            aria-label={t("Arreo, inicio", "Arreo, home")}
            className="group inline-flex items-center text-[#20382b] transition-transform duration-300 hover:-translate-y-0.5 dark:text-[#ecf2e6]"
          >
            <ArreoLogo
              variant="horizontal"
              iconClassName="size-9 sm:size-10"
              textClassName="text-2xl sm:text-3xl"
            />
          </Link>

          <nav
            aria-label={t("Navegación principal", "Main navigation")}
            className="hidden items-center gap-8 text-[13px] font-medium lg:flex"
          >
            {[
              ["#plataforma", t("La plataforma", "Platform")],
              ["#funciones", t("Funcionalidades", "Features")],
              ["#como-funciona", t("Cómo funciona", "How it works")],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="relative py-1.5 text-[#4a594b] transition-colors duration-200 after:absolute after:inset-x-0 after:bottom-0 after:h-[1.5px] after:origin-right after:scale-x-0 after:bg-[#587848] after:transition-transform after:duration-300 hover:text-[#20382b] hover:after:origin-left hover:after:scale-x-100 dark:text-[#b8c7b0] dark:after:bg-[#d9ed94] dark:hover:text-white"
              >
                {label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <select
              aria-label={t("Idioma", "Language")}
              value={locale}
              onChange={(e) => setLocale(e.target.value as "en" | "es-419")}
              className="h-9 cursor-pointer rounded-lg border border-[#dce0d4] bg-white px-2.5 text-xs font-semibold text-[#20382b] transition-colors hover:border-[#587848] focus:outline-none focus:ring-2 focus:ring-[#8db45d] dark:border-[#24382b] dark:bg-[#15231a] dark:text-[#ecf2e6] dark:hover:border-[#9ec468]"
            >
              <option value="es-419">ES</option>
              <option value="en">EN</option>
            </select>

            <button
              type="button"
              onClick={toggleTheme}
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
              className="group inline-flex size-9 items-center justify-center rounded-lg border border-[#dce0d4] bg-white text-[#20382b] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#587848] hover:shadow-sm dark:border-[#24382b] dark:bg-[#15231a] dark:text-[#ecf2e6] dark:hover:border-[#9ec468]"
            >
              {isDark ? (
                <Sun className="size-4 text-[#d9ed94] transition-transform duration-300 group-hover:rotate-45 group-hover:scale-110" />
              ) : (
                <Moon className="size-4 text-[#20382b] transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110" />
              )}
            </button>

            <Link
              href="/login"
              className="hidden px-2.5 py-1.5 text-[13px] font-medium text-[#4a594b] transition-colors hover:text-[#20382b] sm:inline-block dark:text-[#b8c7b0] dark:hover:text-white"
            >
              {t("Iniciar sesión", "Sign in")}
            </Link>

            <Link
              href="/signup"
              className="group inline-flex items-center gap-2 rounded-lg bg-[#20382b] px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#2d4d3b] hover:shadow-md sm:px-4 sm:text-[13px] dark:bg-[#d9ed94] dark:text-[#142419] dark:hover:bg-[#e5f6ab]"
            >
              <span>{t("Comenzar", "Get started")}</span>
              <ArrowUpRight className="hidden size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 xs:inline-block sm:inline-block" />
            </Link>

            <button
              type="button"
              aria-label={t(
                menuOpen ? "Cerrar menú" : "Abrir menú",
                menuOpen ? "Close menu" : "Open menu",
              )}
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMenuOpen(!menuOpen)}
              className="inline-flex size-9 items-center justify-center rounded-lg border border-[#dce0d4] bg-white text-[#20382b] transition-colors hover:border-[#587848] lg:hidden dark:border-[#24382b] dark:bg-[#15231a] dark:text-[#ecf2e6]"
            >
              {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>

        {/* Tablet & Mobile Drawer */}
        {menuOpen && (
          <nav
            id="mobile-navigation"
            aria-label={t("Navegación móvil", "Mobile navigation")}
            className="animate-in fade-in slide-in-from-top-3 border-t border-[#dce0d4] bg-[#f8f8f2]/98 px-6 pt-3 pb-6 duration-200 lg:hidden dark:border-[#24382b] dark:bg-[#0e1812]/98"
          >
            <div className="flex flex-col gap-1">
              {[
                ["#plataforma", t("La plataforma", "Platform")],
                ["#funciones", t("Funcionalidades", "Features")],
                ["#como-funciona", t("Cómo funciona", "How it works")],
              ].map(([href, label]) => (
                <a
                  key={href}
                  href={href}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-between rounded-lg border-b border-[#20382b]/5 px-3 py-3.5 text-sm font-medium text-[#20382b] transition-all hover:bg-[#eaf0dd] hover:pl-4 dark:border-white/5 dark:text-[#ecf2e6] dark:hover:bg-[#18291e]"
                >
                  <span>{label}</span>
                  <ArrowRight className="size-4 text-[#587848] dark:text-[#9ec468]" />
                </a>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Link
                href="/login"
                onClick={() => setMenuOpen(false)}
                className="inline-flex items-center justify-center rounded-lg border border-[#dce0d4] bg-white px-4 py-3 text-xs font-semibold text-[#20382b] transition-colors hover:bg-[#f0f2e9] dark:border-[#24382b] dark:bg-[#15231a] dark:text-[#ecf2e6]"
              >
                {t("Iniciar sesión", "Sign in")}
              </Link>
              <Link
                href="/signup"
                onClick={() => setMenuOpen(false)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#d9ed94] px-4 py-3 text-xs font-semibold text-[#1c3123] shadow-sm transition-transform active:scale-95"
              >
                <span>{t("Crear cuenta", "Create account")}</span>
                <ArrowUpRight className="size-4" />
              </Link>
            </div>
          </nav>
        )}
      </header>

      <main id="contenido">
        {/* Hero Section */}
        <section className="relative isolate flex min-h-[650px] flex-col overflow-hidden bg-[#1c3021] text-white sm:min-h-[710px] 2xl:min-h-[780px]">
          <Image
            src="/images/landing/ranch-hero.webp"
            alt={t(
              "Ganado Brahman en una pradera al amanecer",
              "Brahman cattle in a pasture at sunrise",
            )}
            fill
            sizes="100vw"
            preload
            className="-z-30 object-cover object-[65%_center] sm:object-center motion-safe:animate-[arreo-hero-zoom_2.2s_cubic-bezier(0.22,1,0.36,1)_both]"
          />
          <div className="pointer-events-none absolute inset-0 -z-20 bg-gradient-to-r from-[#09170f]/95 via-[#09170f]/65 to-[#09170f]/25 sm:from-[#09170f]/90 sm:via-[#09170f]/55 sm:to-[#09170f]/15" />
          <div className="pointer-events-none absolute inset-0 -z-20 bg-gradient-to-t from-[#09170f]/80 via-transparent to-transparent" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 -left-28 -z-10 size-[480px] rounded-full bg-[#d9ed94]/15 blur-3xl motion-safe:animate-pulse"
          />

          <div className="relative mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-between gap-10 px-6 pt-12 pb-10 sm:px-10 sm:pt-16 sm:pb-14 lg:flex-row lg:items-end lg:px-16 lg:pt-20 lg:pb-20">
            <div className="max-w-2xl">
              <span className="animate-in fade-in slide-in-from-bottom-3 inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-[10px] font-semibold tracking-[0.18em] text-[#e5ebd8] backdrop-blur-md duration-700">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#d9ed94] opacity-75" />
                  <span className="relative inline-flex size-2 rounded-full bg-[#d9ed94]" />
                </span>
                {t(
                  "TECNOLOGÍA CON LOS PIES EN LA TIERRA",
                  "TECHNOLOGY GROUNDED IN THE FIELD",
                )}
              </span>

              <h1 className="mt-6 text-[42px] leading-[1.04] font-medium tracking-[-0.04em] sm:text-6xl lg:text-7xl xl:text-[82px]">
                <span className="animate-in fade-in slide-in-from-bottom-4 inline-block duration-700 fill-mode-both [animation-delay:120ms]">
                  {t("Tu campo.", "Your land.")}
                </span>
                <br />
                <span className="animate-in fade-in slide-in-from-bottom-4 inline-block duration-700 fill-mode-both [animation-delay:240ms]">
                  {t("Tu ganado.", "Your cattle.")}
                </span>
                <br />
                <em className="animate-in fade-in slide-in-from-bottom-4 inline-block font-serif font-normal text-[#d9ed94] duration-700 fill-mode-both [animation-delay:360ms]">
                  {t("Todo conectado.", "All connected.")}
                </em>
              </h1>

              <p className="animate-in fade-in slide-in-from-bottom-4 mt-5 max-w-md text-sm leading-relaxed text-[#e2e7dc] duration-700 fill-mode-both [animation-delay:480ms] sm:text-[15px] sm:leading-[1.8]">
                {t(
                  "Menos papeles. Más campo. Lleva el control de tu hato desde un solo lugar, incluso donde no llega la señal.",
                  "Less paperwork. More fieldwork. Manage your herd from one place, even where the signal doesn’t reach.",
                )}
              </p>

              <div className="animate-in fade-in slide-in-from-bottom-4 mt-8 flex flex-col items-stretch gap-3.5 duration-700 fill-mode-both [animation-delay:580ms] sm:flex-row sm:items-center sm:gap-6">
                <Link
                  href="/signup"
                  className="group inline-flex min-h-[50px] items-center justify-center gap-3 rounded-lg bg-[#d9ed94] px-6 py-3.5 text-[13px] font-semibold text-[#1d3323] shadow-lg shadow-black/20 transition-all duration-300 hover:-translate-y-1 hover:bg-[#e6f7af] hover:shadow-xl hover:shadow-[#d9ed94]/20"
                >
                  <span>
                    {t("Empieza con tu granja", "Start with your farm")}
                  </span>
                  <ArrowUpRight className="size-4.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>
                <a
                  href="#plataforma"
                  className="group inline-flex items-center justify-center gap-2.5 rounded-lg border border-white/15 bg-white/5 px-5 py-3.5 text-[13px] font-medium text-white backdrop-blur-sm transition-all duration-300 hover:border-white/30 hover:bg-white/10 sm:border-transparent sm:bg-transparent sm:px-2"
                >
                  <span>{t("Conoce Arreo", "Discover Arreo")}</span>
                  <ArrowDown className="size-4 transition-transform duration-300 group-hover:translate-y-1" />
                </a>
              </div>

              <div className="animate-in fade-in mt-6 flex items-center gap-2.5 text-xs text-[#c8d4c0] duration-700 fill-mode-both [animation-delay:700ms]">
                <WifiOff className="size-4 text-[#d9ed94]" />
                <span>
                  {t(
                    "Hecho para el campo. Con o sin internet.",
                    "Built for the field. Online or offline.",
                  )}
                </span>
              </div>
            </div>

            {/* Floating Live Card */}
            <div className="animate-in fade-in slide-in-from-bottom-6 duration-700 fill-mode-both [animation-delay:720ms] lg:mb-2">
              <div className=" flex items-center gap-3.5 rounded-2xl border border-white/25 bg-[#f8f8f2]/95 p-4 text-[#20382b] shadow-2xl backdrop-blur-xl sm:max-w-sm sm:p-5 motion-safe:animate-[arreo-float_6s_ease-in-out_infinite] dark:border-[#d9ed94]/25 dark:bg-[#132118]/95 dark:text-[#ecf2e6]">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#eaf0dd] text-[#587848] dark:bg-[#d9ed94]/15 dark:text-[#d9ed94]">
                  <CloudCheck className="size-5.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <strong className="block truncate text-xs font-semibold sm:text-[13px]">
                    {t("El campo no se detiene.", "The field doesn’t stop.")}
                  </strong>
                  <span className="mt-0.5 block truncate text-[11px] text-[#657063] dark:text-[#98a892]">
                    {t(
                      "Tu información, siempre contigo.",
                      "Your information, always with you.",
                    )}
                  </span>
                </div>
                <span className="relative ml-2 flex size-2.5 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#84a34f] opacity-75" />
                  <span className="relative inline-flex size-2.5 rounded-full bg-[#84a34f]" />
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-white/15 px-6 py-4 text-[9px] tracking-[0.18em] text-[#e1e6d9] sm:px-10 lg:px-16">
            <span>ARREO / {t("GESTIÓN GANADERA", "HERD MANAGEMENT")}</span>
            <a
              href="#plataforma"
              className="inline-flex items-center gap-2.5 transition-colors hover:text-[#d9ed94]"
            >
              <span>{t("EXPLORA LO QUE SIGUE", "EXPLORE WHAT’S NEXT")}</span>
              <ArrowDown className="size-3.5" />
            </a>
          </div>
        </section>

        {/* Promise Strip */}
        <div className="border-b border-[#20382b]/10 bg-[#f0f2e9] px-6 py-6 transition-colors duration-300 sm:px-10 lg:px-16 dark:border-[#d9ed94]/10 dark:bg-[#101b14]">
          <div className="mx-auto grid max-w-[1360px] grid-cols-1 gap-4 xs:grid-cols-2 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Leaf,
                label: t(
                  "Pensado para la vida rural",
                  "Designed for rural life",
                ),
              },
              {
                icon: WifiOff,
                label: t("Trabajo sin conexión", "Offline fieldwork"),
              },
              {
                icon: ShieldCheck,
                label: t(
                  "Tu granja, en tu cuenta",
                  "Your farm, in your account",
                ),
              },
              {
                icon: CloudCheck,
                label: t(
                  "Sincronización automática",
                  "Automatic synchronization",
                ),
              },
            ].map(({ icon: Icon, label }, idx) => (
              <div
                key={label}
                data-reveal
                style={{ transitionDelay: `${idx * 75}ms` }}
                className={`${revealClass} group flex items-center gap-3 rounded-xl px-2 py-1 text-xs font-medium text-[#4a594b] hover:text-[#20382b] dark:text-[#b8c7b0] dark:hover:text-white`}
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/80 text-[#587848] shadow-xs transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6 dark:bg-[#18281e] dark:text-[#9ec468]">
                  <Icon className="size-4" />
                </span>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 01 / Platform Section */}
        <section
          id="plataforma"
          className="mx-auto max-w-[1260px] scroll-mt-24 px-5 py-16 sm:px-8 sm:py-24 lg:px-12"
        >
          <div
            data-reveal
            className={`${revealClass} mb-10 flex flex-col items-start justify-between gap-5 lg:mb-12 lg:flex-row lg:items-end lg:gap-12`}
          >
            <div>
              <span className="mb-4 block text-[10px] font-semibold tracking-[0.2em] text-[#587848] dark:text-[#9ec468]">
                01 / {t("UNA NUEVA FORMA DE TRABAJAR", "A NEW WAY TO WORK")}
              </span>
              <h2 className="text-3xl leading-[1.12] font-medium tracking-[-0.035em] sm:text-4xl lg:text-5xl">
                {t("Toda tu granja.", "Your entire farm.")}
                <br />
                <span className="text-[#87967b] dark:text-[#788b71]">
                  {t("Una sola vista.", "One clear view.")}
                </span>
              </h2>
            </div>
            <p className="max-w-md text-sm leading-[1.85] text-[#657063] dark:text-[#98a892]">
              {t(
                "Del primer registro a la próxima decisión. Transforma los datos de cada día en una visión más clara de tu negocio.",
                "From the first record to the next decision. Turn everyday data into a clearer view of your business.",
              )}
            </p>
          </div>

          {/* Interactive Product Window */}
          <div
            data-reveal
            style={{ transitionDelay: "120ms" }}
            onMouseEnter={() => setAutoCycle(false)}
            className={`${revealClass} overflow-hidden rounded-2xl border border-[#dce0d4] bg-white shadow-xl shadow-[#20382b]/5 transition-colors duration-300 dark:border-[#24382b] dark:bg-[#15231a] dark:shadow-black/40`}
          >
            {/* Window Chrome */}
            <div className="flex h-11 items-center justify-between border-b border-[#e8ecdf] bg-[#f1f3eb] px-4 text-[11px] text-[#657063] sm:px-5 dark:border-[#1e3024] dark:bg-[#18271d] dark:text-[#98a892]">
              <div className="flex items-center gap-1.5">
                <i className="size-2.5 rounded-full bg-[#c2ad97]" />
                <i className="size-2.5 rounded-full bg-[#c9cebf] dark:bg-[#2c4233]" />
                <i className="size-2.5 rounded-full bg-[#c9cebf] dark:bg-[#2c4233]" />
              </div>
              <span className="font-medium">
                arreo / {t("tu granja", "your farm")}
              </span>
              <span className="text-[9px] font-semibold tracking-wider uppercase">
                {t("VISTA ILUSTRATIVA", "ILLUSTRATIVE PREVIEW")}
              </span>
            </div>

            <div className="grid min-h-[400px] grid-cols-1 lg:grid-cols-[220px_1fr]">
              {/* Sidebar / Responsive Tabs */}
              <aside className="flex flex-row gap-1.5 overflow-x-auto border-b border-[#e8ecdf] bg-white p-2.5 lg:flex-col lg:border-r lg:border-b-0 lg:p-5 dark:border-[#1e3024] dark:bg-[#15231a]">
                <div className="mb-6 hidden px-2 lg:flex">
                  <ArreoLogo
                    variant="horizontal"
                    iconClassName="size-7 rounded-lg"
                    textClassName="text-xl"
                  />
                </div>

                {tabs.map((label, index) => {
                  const active = tab === index;
                  return (
                    <button
                      type="button"
                      key={label}
                      onClick={() => handleSelectTab(index)}
                      aria-pressed={active}
                      className={`relative flex flex-1 items-center justify-center gap-2 overflow-hidden rounded-lg px-3 py-2.5 text-left text-xs whitespace-nowrap transition-all duration-200 lg:flex-initial lg:justify-start ${
                        active
                          ? "bg-[#eaf0dd] font-semibold text-[#405834] shadow-2xs dark:bg-[#9ec468]/20 dark:text-[#d9ed94]"
                          : "text-[#657063] hover:bg-[#fafbf7] hover:text-[#20382b] dark:text-[#98a892] dark:hover:bg-[#111c15] dark:hover:text-white"
                      }`}
                    >
                      {index === 0 ? (
                        <BarChart3 className="size-4 shrink-0" />
                      ) : index === 1 ? (
                        <ClipboardList className="size-4 shrink-0" />
                      ) : (
                        <HeartPulse className="size-4 shrink-0" />
                      )}
                      <span>{label}</span>
                      {active && autoCycle && (
                        <i
                          aria-hidden="true"
                          className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-[#587848] motion-safe:animate-[arreo-tab-progress_6s_linear_forwards] dark:bg-[#d9ed94]"
                        />
                      )}
                    </button>
                  );
                })}

                <div className="mt-auto hidden items-center gap-2.5 px-3 pt-5 text-[11px] text-[#657063] lg:flex dark:text-[#98a892]">
                  <Leaf className="size-4 text-[#587848] dark:text-[#9ec468]" />
                  <span>{t("Granja de ejemplo", "Example farm")}</span>
                </div>
              </aside>

              {/* Main Illustrative Dashboard */}
              <div
                aria-live="polite"
                className="min-w-0 bg-[#fafbf7] p-5 sm:p-7 lg:p-8 dark:bg-[#111c15]"
              >
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="block text-[9px] font-semibold tracking-[0.16em] text-[#87967b] uppercase dark:text-[#788b71]">
                      {t("TU CAMPO, AL DÍA", "YOUR FARM AT A GLANCE")}
                    </span>
                    <h3 className="mt-1 text-xl font-semibold tracking-tight text-[#20382b] sm:text-2xl dark:text-[#ecf2e6]">
                      {tabs[tab]}
                      <span className="text-[#587848] dark:text-[#d9ed94]">
                        .
                      </span>
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eaf0dd] px-3 py-1.5 text-[10px] font-semibold text-[#405834] dark:bg-[#9ec468]/15 dark:text-[#d9ed94]">
                    <CircleCheck className="size-3.5" />
                    {t("Sincronizado", "Synced")}
                  </span>
                </div>

                <div
                  key={tab}
                  className="animate-in fade-in slide-in-from-bottom-2 duration-300"
                >
                  {tab === 0 ? (
                    <>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
                        {[
                          [
                            t("Total de animales", "Total animals"),
                            "128",
                            t("En 4 corrales", "In 4 pens"),
                          ],
                          [
                            t("Peso promedio", "Average weight"),
                            "342",
                            "kg",
                          ],
                          [
                            t("Actividades del mes", "Monthly activities"),
                            "24",
                            t("Registradas", "Recorded"),
                          ],
                        ].map(([label, value, note]) => (
                          <div
                            key={label}
                            className="group flex items-center justify-between rounded-xl border border-[#e8ecdf] bg-white p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#587848] hover:shadow-md sm:block dark:border-[#1e3024] dark:bg-[#15231a] dark:hover:border-[#9ec468]"
                          >
                            <div>
                              <span className="block text-[11px] text-[#657063] dark:text-[#98a892]">
                                {label}
                              </span>
                              <small className="text-[10px] text-[#87967b] sm:hidden dark:text-[#788b71]">
                                {note}
                              </small>
                            </div>
                            <strong className="flex items-center justify-between text-2xl font-semibold tracking-tight text-[#20382b] sm:mt-2 sm:mb-1 sm:text-3xl dark:text-[#ecf2e6]">
                              <span>{value}</span>
                              <MoveUpRight className="ml-1 size-4 text-[#587848] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 dark:text-[#9ec468]" />
                            </strong>
                            <small className="hidden text-[10px] text-[#87967b] sm:block dark:text-[#788b71]">
                              {note}
                            </small>
                          </div>
                        ))}
                      </div>

                      <div className="mt-4 rounded-xl border border-[#e8ecdf] bg-white p-4 sm:p-5 dark:border-[#1e3024] dark:bg-[#15231a]">
                        <div className="flex items-center justify-between text-xs">
                          <strong className="font-semibold text-[#20382b] dark:text-[#ecf2e6]">
                            {t("Evolución del peso", "Weight progress")}
                          </strong>
                          <span className="text-[10px] text-[#657063] dark:text-[#98a892]">
                            {t("Últimos 6 meses · kg", "Last 6 months · kg")}
                          </span>
                        </div>
                        <div className="mt-3 flex h-28 items-end gap-3 pt-4 sm:h-32 sm:gap-6">
                          {chartData.map(({ height, month, weight }, i) => (
                            <div
                              key={month}
                              className="group relative flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                            >
                              <span className="pointer-events-none absolute -top-5 rounded bg-[#20382b] px-1.5 py-0.5 text-[9px] font-semibold text-white opacity-0 shadow transition-all duration-200 group-hover:-top-6 group-hover:opacity-100 dark:bg-[#d9ed94] dark:text-[#142419]">
                                {weight}
                              </span>
                              <span
                                style={{
                                  height: `${height}%`,
                                  animationDelay: `${i * 65}ms`,
                                }}
                                className={`w-full max-w-[58px] origin-bottom rounded-t-md transition-colors duration-200 motion-safe:animate-[arreo-bar-grow_0.65s_cubic-bezier(0.22,1,0.36,1)_both] ${
                                  i === chartData.length - 1
                                    ? "bg-[#587848] group-hover:bg-[#466338] dark:bg-[#b8d878] dark:group-hover:bg-[#d9ed94]"
                                    : "bg-[#c4d49f] group-hover:bg-[#7f9c54] dark:bg-[#2e4a35] dark:group-hover:bg-[#7ea34e]"
                                }`}
                              />
                              <small className="text-[10px] text-[#657063] dark:text-[#98a892]">
                                {month}
                              </small>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  ) : tab === 1 ? (
                    <div className="overflow-hidden rounded-xl border border-[#e8ecdf] bg-white dark:border-[#1e3024] dark:bg-[#15231a]">
                      <div className="grid grid-cols-3 gap-2 border-b border-[#e8ecdf] bg-[#f0f2e9] px-4 py-3 text-[10px] font-semibold tracking-wider text-[#657063] uppercase sm:px-5 dark:border-[#1e3024] dark:bg-[#101b14] dark:text-[#98a892]">
                        <span>{t("Identificación", "Identification")}</span>
                        <span>{t("Raza", "Breed")}</span>
                        <span>{t("Peso", "Weight")}</span>
                      </div>
                      {[
                        ["AR-001", "Brahman", "380 kg"],
                        ["AR-002", "Nelore", "325 kg"],
                        ["AR-003", "Brahman", "356 kg"],
                        ["AR-004", "Nelore", "307 kg"],
                      ].map((row) => (
                        <div
                          key={row[0]}
                          className="grid grid-cols-3 gap-2 border-b border-[#e8ecdf] px-4 py-4 text-xs text-[#20382b] transition-colors last:border-b-0 hover:bg-[#eaf0dd]/50 sm:px-5 dark:border-[#1e3024] dark:text-[#ecf2e6] dark:hover:bg-[#9ec468]/10"
                        >
                          {row.map((value, cellIdx) => (
                            <span
                              key={value}
                              className={cellIdx === 0 ? "font-semibold" : ""}
                            >
                              {value}
                            </span>
                          ))}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {[
                        [
                          t("Pesaje del hato", "Herd weighing"),
                          t(
                            "Corral Norte · 32 animales",
                            "North pen · 32 animals",
                          ),
                        ],
                        [
                          t("Control sanitario", "Health check"),
                          t(
                            "Corral Sur · 28 animales",
                            "South pen · 28 animals",
                          ),
                        ],
                        [
                          t("Traslado de animales", "Animal movement"),
                          t(
                            "Corral Este · 12 animales",
                            "East pen · 12 animals",
                          ),
                        ],
                      ].map(([title, note]) => (
                        <div
                          key={title}
                          className="flex items-center gap-3.5 rounded-xl border border-[#e8ecdf] bg-white p-4 transition-all duration-200 hover:translate-x-1 hover:border-[#587848] dark:border-[#1e3024] dark:bg-[#15231a] dark:hover:border-[#9ec468]"
                        >
                          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#eaf0dd] text-[#587848] dark:bg-[#9ec468]/15 dark:text-[#d9ed94]">
                            <Check className="size-4.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <strong className="block truncate text-xs font-semibold text-[#20382b] sm:text-[13px] dark:text-[#ecf2e6]">
                              {title}
                            </strong>
                            <span className="mt-0.5 block truncate text-[11px] text-[#657063] dark:text-[#98a892]">
                              {note}
                            </span>
                          </div>
                          <small className="shrink-0 text-[10px] font-semibold text-[#587848] dark:text-[#9ec468]">
                            {t("Registrado", "Recorded")}
                          </small>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div
            data-reveal
            className={`${revealClass} mt-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[#657063] dark:text-[#98a892]`}
          >
            <span>
              {t(
                "Una vista de lo que puedes organizar con Arreo. Datos de ejemplo.",
                "A glimpse of what you can organize with Arreo. Example data.",
              )}
            </span>
            <Link
              href="/signup"
              className="group inline-flex items-center gap-2 font-semibold text-[#405834] transition-colors hover:text-[#20382b] dark:text-[#d9ed94] dark:hover:text-white"
            >
              <span>{t("Hazlo tuyo", "Make it yours")}</span>
              <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
          </div>
        </section>

        {/* 02 / Features Section */}
        <section
          id="funciones"
          className="scroll-mt-24 bg-[#eeefe6] transition-colors duration-300 dark:bg-[#111d15]"
        >
          <div className="mx-auto max-w-[1260px] px-5 py-16 sm:px-8 sm:py-24 lg:px-12">
            <div
              data-reveal
              className={`${revealClass} mb-10 flex flex-col items-start justify-between gap-5 lg:mb-14 lg:flex-row lg:items-end lg:gap-12`}
            >
              <div>
                <span className="mb-4 block text-[10px] font-semibold tracking-[0.2em] text-[#587848] dark:text-[#9ec468]">
                  02 / {t("MENOS COMPLICACIONES", "FEWER COMPLICATIONS")}
                </span>
                <h2 className="text-3xl leading-[1.12] font-medium tracking-[-0.035em] sm:text-4xl lg:text-5xl">
                  {t("Más control.", "More control.")}
                  <br />
                  <span className="text-[#87967b] dark:text-[#788b71]">
                    {t("Más tranquilidad.", "More peace of mind.")}
                  </span>
                </h2>
              </div>
              <p className="max-w-md text-sm leading-[1.85] text-[#657063] dark:text-[#98a892]">
                {t(
                  "Herramientas que entienden tu día a día. Lo que necesitas para cuidar tu ganado y hacer avanzar tu granja.",
                  "Tools that understand your everyday work. What you need to care for your cattle and move your farm forward.",
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
              {features.map(({ icon: Icon, title, text }, index) => (
                <article
                  key={title}
                  data-reveal
                  style={{ transitionDelay: `${index * 90}ms` }}
                  className={`${revealClass} group relative overflow-hidden rounded-2xl border border-[#dce0d4] bg-white/80 p-6 backdrop-blur-xs transition-all duration-300 hover:-translate-y-1.5 hover:border-[#587848] hover:bg-white hover:shadow-xl hover:shadow-[#20382b]/5 dark:border-[#24382b] dark:bg-[#15231a]/90 dark:hover:border-[#9ec468] dark:hover:bg-[#17281d]`}
                >
                  <div className="mb-7 flex items-center justify-between">
                    <span className="grid size-12 place-items-center rounded-xl bg-[#eaf0dd] text-[#587848] transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105 dark:bg-[#9ec468]/15 dark:text-[#d9ed94]">
                      <Icon className="size-6" strokeWidth={1.6} />
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#87967b] dark:text-[#788b71]">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="mb-2.5 text-lg leading-snug font-semibold tracking-tight text-[#20382b] dark:text-[#ecf2e6]">
                    {title}
                  </h3>
                  <p className="text-[13px] leading-[1.8] text-[#657063] dark:text-[#98a892]">
                    {text}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Field Section */}
        <section className="mx-auto grid max-w-[1260px] grid-cols-1 items-center gap-10 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1.05fr_1fr] lg:gap-20 lg:px-12">
          <div
            data-reveal
            className={`${revealClass} group relative h-[360px] overflow-hidden rounded-2xl bg-[#223527] shadow-xl sm:h-[440px] lg:h-[480px]`}
          >
            <Image
              src="/images/landing/cattle-field.webp"
              alt={t(
                "Vaca Brahman en un campo verde con ganado al fondo",
                "Brahman cow in a green pasture with cattle in the background",
              )}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover object-[55%_center] transition-transform duration-700 ease-out group-hover:scale-105"
            />
            <span className="absolute bottom-5 left-5 inline-flex items-center gap-2.5 rounded-xl border border-white/30 bg-[#f8f8f2]/95 px-4 py-3 text-[10px] font-semibold tracking-[0.12em] text-[#20382b] shadow-lg backdrop-blur-md dark:border-[#d9ed94]/25 dark:bg-[#132118]/95 dark:text-[#ecf2e6]">
              <WifiOff className="size-4 text-[#587848] dark:text-[#d9ed94]" />
              {t("SIN SEÑAL. SIN PAUSA.", "NO SIGNAL. NO PAUSE.")}
            </span>
          </div>

          <div
            data-reveal
            style={{ transitionDelay: "120ms" }}
            className={revealClass}
          >
            <span className="mb-4 block text-[10px] font-semibold tracking-[0.2em] text-[#587848] dark:text-[#9ec468]">
              {t("LA OFICINA ES EL CAMPO", "THE FIELD IS YOUR OFFICE")}
            </span>
            <h2 className="text-3xl leading-[1.12] font-medium tracking-[-0.035em] sm:text-4xl lg:text-5xl">
              {t("Donde estés.", "Wherever you are.")}
              <br />
              <span className="text-[#87967b] dark:text-[#788b71]">
                {t("Como trabajas.", "However you work.")}
              </span>
            </h2>
            <p className="mt-5 max-w-md text-sm leading-[1.85] text-[#657063] dark:text-[#98a892]">
              {t(
                "Sabemos que la mejor señal no siempre está donde está tu ganado. Por eso Arreo te acompaña más allá de la conexión.",
                "We know the best signal isn’t always where your cattle are. That’s why Arreo goes beyond the connection.",
              )}
            </p>
            <ul className="my-7 flex flex-col gap-3.5">
              {[
                t(
                  "Registra la información desde tu celular.",
                  "Record information from your phone.",
                ),
                t(
                  "Sigue trabajando cuando pierdas la señal.",
                  "Keep working when the signal drops.",
                ),
                t(
                  "Sincroniza al volver a conectarte.",
                  "Sync when you reconnect.",
                ),
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-3 text-[13px] text-[#4a594b] transition-transform duration-200 hover:translate-x-1 dark:text-[#b8c7b0]"
                >
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#eaf0dd] text-[#587848] dark:bg-[#9ec468]/15 dark:text-[#d9ed94]">
                    <Check className="size-3.5" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/signup"
              className="group inline-flex items-center gap-4 border-b-2 border-[#587848] pb-2 text-[13px] font-semibold text-[#20382b] transition-all hover:gap-6 hover:text-[#587848] dark:border-[#9ec468] dark:text-[#ecf2e6] dark:hover:text-[#d9ed94]"
            >
              <span>
                {t("Lleva tu granja contigo", "Take your farm with you")}
              </span>
              <ArrowUpRight className="size-4.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>
        </section>

        {/* 03 / Steps Section */}
        <section
          id="como-funciona"
          className="mx-auto max-w-[1260px] scroll-mt-24 border-t border-[#dce0d4] px-5 py-16 sm:px-8 sm:py-24 lg:px-12 dark:border-[#24382b]"
        >
          <div data-reveal className={`${revealClass} text-center`}>
            <span className="mb-4 block text-[10px] font-semibold tracking-[0.2em] text-[#587848] dark:text-[#9ec468]">
              03 / {t("EL PRIMER PASO ES SIMPLE", "THE FIRST STEP IS SIMPLE")}
            </span>
            <h2 className="text-3xl leading-[1.12] font-medium tracking-[-0.035em] sm:text-4xl lg:text-5xl">
              {t("Del campo al control.", "From field to clarity.")}
            </h2>
            <p className="mx-auto mt-4 max-w-md text-sm leading-[1.85] text-[#657063] dark:text-[#98a892]">
              {t(
                "Empieza con lo que tienes. Organiza a tu ritmo.",
                "Start with what you have. Organize at your own pace.",
              )}
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3 lg:gap-8">
            {[
              [
                t("Crea tu espacio", "Create your space"),
                t(
                  "Registra tu cuenta y configura la información de tu granja y tus corrales.",
                  "Register your account and set up your farm and pens.",
                ),
              ],
              [
                t("Conoce tu hato", "Know your herd"),
                t(
                  "Añade tus animales y empieza a construir su historial con cada registro.",
                  "Add your animals and start building their history with every record.",
                ),
              ],
              [
                t("Decide con claridad", "Decide with clarity"),
                t(
                  "Consulta tus actividades, revisa reportes y mantén el control de tu operación.",
                  "Check your activities, review reports and stay in control of your operation.",
                ),
              ],
            ].map(([title, text], i) => (
              <article
                key={title}
                data-reveal
                style={{ transitionDelay: `${i * 110}ms` }}
                className={`${revealClass} group rounded-2xl border border-[#dce0d4] bg-white p-6 transition-all duration-300 hover:-translate-y-1.5 hover:border-[#587848] hover:shadow-xl hover:shadow-[#20382b]/5 sm:p-7 dark:border-[#24382b] dark:bg-[#15231a] dark:hover:border-[#9ec468]`}
              >
                <span className="flex items-center justify-between border-b border-[#e8ecdf] pb-4 font-serif text-4xl text-[#587848] dark:border-[#1e3024] dark:text-[#9ec468]">
                  <span>0{i + 1}</span>
                  <ArrowRight className="size-5 text-[#87967b] transition-transform duration-300 group-hover:translate-x-1.5 group-hover:text-[#587848] dark:text-[#788b71] dark:group-hover:text-[#d9ed94]" />
                </span>
                <h3 className="mt-5 mb-2.5 text-lg font-semibold tracking-tight text-[#20382b] dark:text-[#ecf2e6]">
                  {title}
                </h3>
                <p className="text-[13px] leading-[1.8] text-[#657063] dark:text-[#98a892]">
                  {text}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* FAQ Section */}
        <section className="mx-auto grid max-w-[1260px] grid-cols-1 gap-10 border-t border-[#dce0d4] px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1fr_1.3fr] lg:gap-20 lg:px-12 dark:border-[#24382b]">
          <div data-reveal className={revealClass}>
            <span className="mb-4 block text-[10px] font-semibold tracking-[0.2em] text-[#587848] dark:text-[#9ec468]">
              {t("POR SI TE LO PREGUNTABAS", "IN CASE YOU WERE WONDERING")}
            </span>
            <h2 className="text-3xl leading-[1.12] font-medium tracking-[-0.035em] sm:text-4xl lg:text-5xl">
              {t("Hablemos claro.", "Let’s be clear.")}
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-[1.85] text-[#657063] dark:text-[#98a892]">
              {t(
                "Respuestas simples para empezar con confianza.",
                "Simple answers to help you get started.",
              )}
            </p>
          </div>

          <div
            data-reveal
            style={{ transitionDelay: "100ms" }}
            className={`${revealClass} divide-y divide-[#dce0d4] border-y border-[#dce0d4] dark:divide-[#24382b] dark:border-[#24382b]`}
          >
            {faqs.map(([question, answer]) => (
              <details
                key={question}
                className="group/faq transition-colors open:bg-white/60 dark:open:bg-[#15231a]/60"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-sm font-medium text-[#20382b] transition-colors hover:text-[#587848] [&::-webkit-details-marker]:hidden dark:text-[#ecf2e6] dark:hover:text-[#d9ed94]">
                  <span>{question}</span>
                  <ChevronDown className="size-4.5 shrink-0 text-[#587848] transition-transform duration-300 group-open/faq:rotate-180 dark:text-[#9ec468]" />
                </summary>
                <p className="animate-in fade-in slide-in-from-top-1 pr-6 pb-5 text-[13px] leading-[1.85] text-[#657063] duration-200 dark:text-[#98a892]">
                  {answer}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* Final CTA Section */}
        <section className="relative isolate overflow-hidden bg-[#1e3526] px-6 py-20 text-center text-white sm:py-24 dark:bg-[#112117]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-4 -right-20 -z-10 text-[#82a069] opacity-15 motion-safe:animate-[arreo-float-slow_12s_ease-in-out_infinite]"
          >
            <Sprout className="size-[460px] sm:size-[540px]" strokeWidth={0.4} />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 -z-10 size-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#d9ed94]/10 blur-3xl"
          />

          <div
            data-reveal
            className={`${revealClass} relative z-10 mx-auto max-w-2xl`}
          >
            <span className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-[10px] font-semibold tracking-[0.18em] text-[#e5ebd8]">
              <span className="size-2 rounded-full bg-[#d9ed94]" />
              {t("EL FUTURO SE CULTIVA HOY", "THE FUTURE STARTS TODAY")}
            </span>
            <h2 className="mt-6 text-3xl leading-[1.14] font-medium tracking-[-0.035em] text-white sm:text-5xl lg:text-[56px]">
              {t("Tu próximo gran paso", "Your next big step")}
              <br />
              <em className="font-serif font-normal text-[#d9ed94]">
                {t("empieza en el campo.", "starts in the field.")}
              </em>
            </h2>
            <p className="mx-auto mt-5 mb-8 max-w-md text-sm leading-[1.85] text-[#bfd0b6]">
              {t(
                "Dale a tu trabajo el orden que merece. Haz espacio para lo que más importa.",
                "Give your work the structure it deserves. Make room for what matters most.",
              )}
            </p>
            <Link
              href="/signup"
              className="group inline-flex min-h-[50px] items-center justify-center gap-3 rounded-lg bg-[#d9ed94] px-7 py-3.5 text-[13px] font-semibold text-[#1d3323] shadow-lg shadow-black/20 transition-all duration-300 hover:-translate-y-1 hover:bg-[#e6f7af] hover:shadow-xl hover:shadow-[#d9ed94]/20"
            >
              <span>{t("Crear mi cuenta", "Create my account")}</span>
              <ArrowUpRight className="size-4.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="mx-auto max-w-[1440px] px-6 pt-12 pb-8 sm:px-10 lg:px-16">
        <div className="flex flex-wrap items-center gap-6 border-b border-[#dce0d4] pb-8 dark:border-[#24382b]">
          <Link
            href="/"
            className="group inline-flex items-center text-[#20382b] dark:text-[#ecf2e6]"
          >
            <ArreoLogo
              variant="horizontal"
              iconClassName="size-8 rounded-lg"
              textClassName="text-2xl"
            />
          </Link>
          <span className="text-xs text-[#657063] dark:text-[#98a892]">
            {t("Conectados con lo que importa.", "Connected to what matters.")}
          </span>
          <a
            href="#contenido"
            className="ml-auto inline-flex items-center gap-2 text-xs font-semibold text-[#587848] transition-transform hover:-translate-y-0.5 dark:text-[#9ec468]"
          >
            <span>{t("Volver arriba", "Back to top")}</span>
            <ArrowUpRight className="size-4" />
          </a>
        </div>
        <div className="flex flex-col items-start justify-between gap-4 pt-6 text-xs text-[#657063] sm:flex-row sm:items-center dark:text-[#98a892]">
          <span>
            {t(
              "Sistema de Registro de Ganado · Proyecto PR3B",
              "Cattle Registration System · PR3B Project",
            )}
          </span>
          <div className="flex gap-6 font-medium">
            <Link
              href="/login"
              className="transition-colors hover:text-[#20382b] dark:hover:text-white"
            >
              {t("Iniciar sesión", "Sign in")}
            </Link>
            <Link
              href="/signup"
              className="transition-colors hover:text-[#20382b] dark:hover:text-white"
            >
              {t("Crear cuenta", "Create account")}
            </Link>
          </div>
          <span className="hidden md:inline">
            {t("Hecho para el trabajo de campo.", "Made for fieldwork.")}
          </span>
        </div>
      </footer>
    </div>
  );
}
