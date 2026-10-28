"use client";
import { useT } from "@/i18n/LanguageProvider";

import { useState } from "react";
import { cn } from "cn";

interface MessageQuotaRingProps {
  used: number;
  limit: number;
  className?: string;
}

/** Anillo del cupo IA (sin número al centro). Hover/click muestra restantes. */
export function MessageQuotaRing({
  used,
  limit,
  className,
}: MessageQuotaRingProps) {
  const translate = useT();
  const [open, setOpen] = useState(false);
  const safeLimit = Math.max(limit, 1);
  const remaining = Math.max(0, limit - used);
  // Arco visible (color del icono) = usado; tramo gris = restante.
  const usedRatio = Math.min(1, Math.max(0, used / safeLimit));
  const size = 16;
  const stroke = 1.75;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  // Desde las 12, sentido horario (SVG + rotate -90°).
  const offset = circumference * (1 - usedRatio);

  const label =
    remaining === 1
      ? "1 mensaje restante este mes"
      : `${remaining} mensajes restantes este mes`;

  return (
    <button
      type="button"
      className={cn(
        "relative inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
        className,
      )}
      aria-label={translate(label)}
      title={translate(label)}
      onClick={() => setOpen((v) => !v)}
      onBlur={() => setOpen(false)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden
      >
        {/* Gris = mensajes que quedan */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="opacity-25"
        />
        {/* Color del micrófono = mensajes usados (crece en sentido horario) */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-300"
        />
      </svg>

      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 z-10 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md border border-border bg-popover px-2 py-1 text-[11px] text-popover-foreground shadow-md"
        >
          {translate(label)}
        </span>
      )}
    </button>
  );
}
