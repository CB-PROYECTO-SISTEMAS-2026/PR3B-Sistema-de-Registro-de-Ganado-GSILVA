"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  Building2,
  ChevronRight,
  CircleUserRound,
  Info,
  Settings2,
  ShieldCheck,
  Syringe,
  type LucideIcon,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { ProfileForm } from "@/features/auth/components/ProfileForm";
import { ChangePasswordForm } from "@/features/auth/components/ChangePasswordForm";
import { FarmSettingsForm } from "@/features/farm-settings/components/FarmSettingsForm";
import { VaccineCatalog } from "@/features/farm-settings/components/VaccineCatalog";
import { useT } from "@/i18n/LanguageProvider";
import { roleLabels } from "@/features/workspace/access";
import styles from "./settings.module.css";

type SectionId = "profile" | "security" | "farm" | "vaccines";
interface SettingsSection {
  id: SectionId;
  label: string;
  subtitle: string;
  title: string;
  description: string;
  hint: string;
  icon: LucideIcon;
  ownerOnly?: boolean;
}

const SECTIONS: SettingsSection[] = [
  {
    id: "profile",
    label: "Mi perfil",
    subtitle: "Datos personales",
    title: "Tu información personal",
    description: "Mantén tus datos personales y de contacto actualizados.",
    hint: "Tu información de cuenta es independiente de la configuración de la granja.",
    icon: CircleUserRound,
  },
  {
    id: "security",
    label: "Seguridad",
    subtitle: "Contraseña de acceso",
    title: "Protege tu cuenta",
    description: "Actualiza tu contraseña de acceso desde un solo lugar.",
    hint: "Para cambiarla, confirma tu contraseña actual.",
    icon: ShieldCheck,
  },
  {
    id: "farm",
    label: "Mi granja",
    subtitle: "Nombre e idioma",
    title: "Una granja a tu medida",
    description:
      "Personaliza el nombre y el idioma predeterminado de tu granja.",
    hint: "Esta configuración es compartida por los usuarios de tu granja.",
    icon: Building2,
    ownerOnly: true,
  },
  {
    id: "vaccines",
    label: "Vacunas",
    subtitle: "Catálogo sanitario",
    title: "Tu catálogo de vacunas",
    description: "Organiza el catálogo y define las vacunas obligatorias.",
    hint: "Las vacunas inactivas conservan su historial de aplicaciones.",
    icon: Syringe,
    ownerOnly: true,
  },
];

export default function SettingsPage() {
  const t = useT();
  const { user } = useAuth();
  const [activeSection, setActiveSection] = useState<SectionId>("profile");
  const [visitedSections, setVisitedSections] = useState<SectionId[]>([
    "profile",
  ]);
  const sections = SECTIONS.filter(
    (section) => !section.ownerOnly || user?.role === "OWNER",
  );
  const selected =
    sections.find((section) => section.id === activeSection)?.id ?? "profile";
  const initials = `${user?.firstName.charAt(0) ?? ""}${user?.lastName.charAt(0) ?? ""}`;

  function changeSection(value: unknown) {
    const section = sections.find((item) => item.id === value);
    if (!section) return;
    setActiveSection(section.id);
    setVisitedSections((current) =>
      current.includes(section.id) ? current : [...current, section.id],
    );
  }

  return (
    <div
      className={`${styles.page} mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10`}
    >
      <header className="mb-5 flex flex-col gap-4 sm:mb-7 sm:gap-5 md:mb-9 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-2.5 py-1 text-[11px] font-medium text-primary sm:mb-3 sm:px-3 sm:text-xs">
            <Settings2 className="size-3.5" aria-hidden />
            {t("Tu espacio, a tu manera")}
          </div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-3xl md:text-4xl">
            {t("Configuración")}
          </h1>
          <p className="mt-1.5 max-w-lg text-xs leading-relaxed text-muted-foreground sm:mt-2 sm:text-sm">
            {t("Administra tu cuenta y las preferencias de tu granja.")}
          </p>
        </div>
        {user && (
          <div className="flex w-full min-w-0 items-center gap-3 rounded-2xl border bg-card px-3 py-2.5 shadow-sm sm:w-auto sm:px-4 sm:py-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xs font-semibold text-primary sm:size-11 sm:text-sm">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">
                {user.firstName} {user.lastName}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t(roleLabels[user.role] ?? "Colaborador")}
              </p>
            </div>
          </div>
        )}
      </header>

      <Tabs value={selected} onValueChange={changeSection} className="gap-5 sm:gap-7">
        <TabsList
          aria-label={t("Secciones de configuración")}
          className={`grid w-full gap-1 rounded-2xl border bg-card p-1.5 shadow-sm group-data-horizontal/tabs:h-auto sm:gap-1.5 sm:p-2 ${sections.length === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2"}`}
        >
          {sections.map(({ id, label, subtitle, icon: Icon }) => (
            <TabsTrigger
              key={id}
              value={id}
              className="group/setting-tab h-auto min-w-0 justify-start gap-2 rounded-xl px-2.5 py-2.5 text-left transition-colors duration-200 hover:bg-muted/70 data-active:border-primary/15 data-active:bg-primary/5 data-active:text-primary data-active:shadow-none motion-reduce:transition-none sm:gap-3 sm:px-4 sm:py-4"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground transition-colors group-data-active/setting-tab:bg-primary/10 group-data-active/setting-tab:text-primary motion-reduce:transition-none sm:size-9">
                <Icon className="size-4 sm:size-[18px]" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold sm:text-sm">
                  {t(label)}
                </span>
                <span className="mt-0.5 hidden truncate text-xs font-normal text-muted-foreground lg:block">
                  {t(subtitle)}
                </span>
              </span>
              <ChevronRight
                className="ml-auto hidden size-3.5 shrink-0 opacity-0 transition-opacity group-data-active/setting-tab:opacity-100 motion-reduce:transition-none xl:block"
                aria-hidden
              />
            </TabsTrigger>
          ))}
        </TabsList>

        {sections.map((section) => (
          <TabsContent
            key={section.id}
            value={section.id}
            keepMounted
            className={styles.panel}
          >
            <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-9">
              <aside className="space-y-3 px-0.5 pt-0.5 sm:space-y-5 sm:px-1 sm:pt-1 lg:pt-3">
                <div>
                  <div className="mb-4 hidden size-11 items-center justify-center rounded-xl border border-primary/15 bg-primary/5 text-primary lg:flex">
                    <section.icon className="size-5" aria-hidden />
                  </div>
                  <h2 className="text-base font-semibold tracking-tight sm:text-xl">
                    {t(section.title)}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:mt-2 sm:text-sm">
                    {t(section.description)}
                  </p>
                </div>
                <div className="flex gap-2 rounded-xl border border-dashed bg-card/50 p-3 text-[11px] leading-relaxed text-muted-foreground sm:p-4 sm:text-xs lg:gap-2.5">
                  <Info
                    className="mt-0.5 size-3.5 shrink-0 text-primary/70 sm:size-4"
                    aria-hidden
                  />
                  <p>{t(section.hint)}</p>
                </div>
                <div className="hidden items-center gap-1.5 text-xs text-muted-foreground/70 lg:flex">
                  <ArrowUpRight className="size-3.5" aria-hidden />
                  {t("Los cambios se guardan en cada sección.")}
                </div>
              </aside>
              <div className="min-w-0">
                {visitedSections.includes(section.id) && (
                  <>
                    {section.id === "profile" && <ProfileForm />}
                    {section.id === "security" && <ChangePasswordForm />}
                    {section.id === "farm" && <FarmSettingsForm />}
                    {section.id === "vaccines" && <VaccineCatalog />}
                  </>
                )}
              </div>
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
