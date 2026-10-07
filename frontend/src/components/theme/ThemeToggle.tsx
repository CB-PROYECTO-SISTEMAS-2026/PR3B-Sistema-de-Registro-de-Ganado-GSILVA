"use client";

import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/theme/ThemeProvider";

const LABEL: Record<"light" | "dark", string> = {
  light: "Claro",
  dark: "Oscuro",
};

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const next = resolvedTheme === "dark" ? "light" : "dark";

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => setTheme(next)}
      title={`Tema: ${LABEL[resolvedTheme]}`}
    >
      {LABEL[resolvedTheme]}
    </Button>
  );
}
