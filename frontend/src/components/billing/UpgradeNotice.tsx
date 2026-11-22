"use client";

import { T, useT } from "@/i18n/LanguageProvider";
import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";

interface UpgradeNoticeProps {
  title: string;
  requiredPlan: string | null;
  compact?: boolean;
}

export function UpgradeNotice({
  title,
  requiredPlan,
  compact = false,
}: UpgradeNoticeProps) {
  const translate = useT();
  const description = requiredPlan
    ? `Disponible desde el plan ${requiredPlan}.`
    : "Tu plan actual no incluye esta función.";

  if (compact) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-primary/30 bg-primary/5 px-4 py-3 text-sm animate-in fade-in duration-300 motion-reduce:animate-none">
        <span className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-primary" />
          <span>
            <span className="font-medium">{translate(title)}</span>{" "}
            <span className="text-muted-foreground">
              {translate(description)}
            </span>
          </span>
        </span>
        <Link
          href="/subscription"
          className="flex items-center gap-1 font-medium text-primary hover:underline"
        >
          <T text="Ver planes" />
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center rounded-lg border bg-card p-8 text-center animate-in fade-in slide-in-from-bottom-4 duration-500 motion-reduce:animate-none">
      <div className="rounded-full bg-primary/10 p-3 text-primary">
        <Lock className="h-6 w-6" />
      </div>
      <h2 className="mt-4 text-lg font-semibold">{translate(title)}</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {translate(description)}
      </p>
      <Link
        href="/subscription"
        className="mt-6 flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-all hover:brightness-110 active:scale-[0.97]"
      >
        <T text="Ver planes" />
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
