"use client";

import { useState } from "react";
import { Bot } from "lucide-react";
import { usePlanAccess } from "@/features/billing/hooks/usePlanAccess";
import { ChatDialog } from "./ChatDialog";
import { cn } from "cn";

export function ChatFab() {
  const [open, setOpen] = useState(false);
  const { aiMessages } = usePlanAccess();
  const label =
    aiMessages != null && aiMessages.limit != null
      ? `${aiMessages.used}/${aiMessages.limit}`
      : "IA";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "fixed right-4 bottom-4 z-40 flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-medium text-primary-foreground shadow-lg",
          "hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          "sm:right-6 sm:bottom-6",
        )}
        aria-label="Abrir asistente IA"
      >
        <Bot className="size-5" />
        <span className="tabular-nums">{label}</span>
      </button>
      <ChatDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
