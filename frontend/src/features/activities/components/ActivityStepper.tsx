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
      className={cn("flex w-full items-start", className)}
      aria-label={translate("Pasos del registro")}
    >
      {order.map((step, index) => {
        const done = index < currentIndex;
        const active =
          step === current ||
          (assignOnly && current === "specific" && step === "preview");
        const label =
          assignOnly && step === "preview"
            ? translate("Asignación")
            : translate(LABELS[step]);

        return (
          <li
            key={step}
            className="flex min-w-0 flex-1 flex-col items-center"
            aria-current={active ? "step" : undefined}
          >
            <div className="flex w-full items-center">
              <div
                className={cn(
                  "h-px flex-1",
                  index === 0
                    ? "bg-transparent"
                    : done || active
                      ? "bg-primary/40"
                      : "bg-border",
                )}
                aria-hidden
              />
              <div
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold sm:size-9 sm:text-sm",
                  active && "bg-primary text-primary-foreground",
                  done && "bg-primary/20 text-primary",
                  !active && !done && "bg-muted text-muted-foreground",
                )}
              >
                {index + 1}
              </div>
              <div
                className={cn(
                  "h-px flex-1",
                  index === order.length - 1
                    ? "bg-transparent"
                    : done
                      ? "bg-primary/40"
                      : "bg-border",
                )}
                aria-hidden
              />
            </div>
            <span
              className={cn(
                "mt-2 max-w-[6.5rem] px-1 text-center text-[11px] leading-snug sm:max-w-none sm:text-xs md:text-sm",
                active
                  ? "font-medium text-foreground"
                  : "text-muted-foreground",
              )}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
