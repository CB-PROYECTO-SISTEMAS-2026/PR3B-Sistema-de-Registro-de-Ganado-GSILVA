"use client";
import { useT } from "@/i18n/LanguageProvider";

import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/theme/ThemeProvider";

export function ThemeToggle() {
  const translate = useT();
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const next = isDark ? "light" : "dark";

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      onClick={() => setTheme(next)}
      title={
        isDark
          ? translate("Cambiar a tema claro")
          : translate("Cambiar a tema oscuro")
      }
      aria-label={
        isDark
          ? translate("Cambiar a tema claro")
          : translate("Cambiar a tema oscuro")
      }
    >
      {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
      <span className="sr-only">
        {isDark ? translate("Claro") : translate("Oscuro")}
      </span>
    </Button>
  );
}
