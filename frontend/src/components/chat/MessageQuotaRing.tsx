"use client";

import { useState } from "react";
import { cn } from "cn";

interface MessageQuotaRingProps {
  used: number;
  limit: number;
  className?: string;
}

/** Anillo del cupo IA (sin número al centro). Hover/click muestra restantes. */
export function MessageQuotaRing({ used, limit, className }: MessageQuotaRingProps) {
  const [open, setOpen] = useState(false);
  const safeLimit = Math.max(limit, 1);
  const remaining = Math.max(0, limit - used);
  const ratio = Math.min(1, Math.max(0, remaining / safeLimit));
  const size = 16;
  const stroke = 1.75;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - ratio);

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
      aria-label={label}
      title={label}
      onClick={() => setOpen((v) => !v)}
      onBlur={() => setOpen(false)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="opacity-25"
        />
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
          {label}
        </span>
      )}
    </button>
  );
}
