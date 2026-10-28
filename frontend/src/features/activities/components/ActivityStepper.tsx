"use client";
import { useT } from "@/i18n/LanguageProvider";

import { cn } from "cn";

export type ActivityWizardStep = "common" | "specific" | "preview";

const LABELS: Record<ActivityWizardStep, string> = {
  common: "Datos comunes",
  specific: "Datos del registro",
  preview: "Confirmación",
};

const FULL_ORDER: ActivityWizardStep[] = ["common", "specific", "preview"];
const ASSIGN_ORDER: ActivityWizardStep[] = ["common", "preview"];

export function ActivityStepper({
  current,
  className,
  assignOnly = false,
}: {
  current: ActivityWizardStep;
  className?: string;
  /** Solo datos comunes + confirmación (tarea para otro responsable). */
  assignOnly?: boolean;
}) {
  const translate = useT();
  const order = assignOnly ? ASSIGN_ORDER : FULL_ORDER;
  const currentIndex = order.indexOf(
    current === "specific" && assignOnly ? "preview" : current,
  );

  return (
    <ol
      className={cn("flex items-center gap-2", className)}
      aria-label={translate("Pasos del registro")}
    >
      {order.map((step, index) => {
        const done = index < currentIndex;
        const active =
          step === current ||
          (assignOnly && current === "specific" && step === "preview");
        return (
          <li key={step} className="flex min-w-0 flex-1 items-center gap-2">
            <div
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                active && "bg-primary text-primary-foreground",
                done && "bg-primary/20 text-primary",
                !active && !done && "bg-muted text-muted-foreground",
              )}
            >
              {index + 1}
            </div>
            <span
              className={cn(
                "truncate text-xs sm:text-sm",
                active
                  ? "font-medium text-foreground"
                  : "text-muted-foreground",
              )}
            >
              {assignOnly && step === "preview"
                ? translate("Asignación")
                : translate(LABELS[step])}
            </span>
            {index < order.length - 1 && (
              <div
                className="mx-1 hidden h-px flex-1 bg-border sm:block"
                aria-hidden
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
