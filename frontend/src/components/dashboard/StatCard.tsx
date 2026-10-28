import { T } from "@/i18n/LanguageProvider";
import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface StatCardProps {
  label: string;
  value: number | string;
  detail?: string;
  icon: LucideIcon;
}

export function StatCard({ label, value, detail, icon: Icon }: StatCardProps) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <T text={label} />
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold">{value}</span>
            {detail && (
              <span className="text-xs font-medium text-primary">{detail}</span>
            )}
          </div>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <Icon className="h-5 w-5" />
        </div>
      </CardContent>
    </Card>
  );
}
