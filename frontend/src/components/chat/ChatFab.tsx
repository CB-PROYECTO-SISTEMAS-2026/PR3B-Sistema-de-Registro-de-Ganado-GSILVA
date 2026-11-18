"use client";
import { useT } from "@/i18n/LanguageProvider";

import { usePathname, useRouter } from "next/navigation";
import { Bot } from "lucide-react";
import { usePlanAccess } from "@/features/billing/hooks/usePlanAccess";
import { cn } from "cn";

export function ChatFab() {
  const translate = useT();
  const router = useRouter();
  const pathname = usePathname();
  const { aiMessages } = usePlanAccess();
  const label =
    aiMessages != null && aiMessages.limit != null
      ? `${aiMessages.used}/${aiMessages.limit}`
      : "IA";

  if (pathname === "/chat") return null;

  return (
    <button
      type="button"
      onClick={() => router.push("/chat")}
      className={cn(
        "fixed right-4 bottom-4 z-40 flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-medium text-primary-foreground shadow-lg",
        "hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        "sm:right-6 sm:bottom-6",
      )}
      aria-label={translate("Abrir asistente IA")}
    >
      <Bot className="size-5" />
      <span className="tabular-nums">{translate(label)}</span>
    </button>
  );
}
