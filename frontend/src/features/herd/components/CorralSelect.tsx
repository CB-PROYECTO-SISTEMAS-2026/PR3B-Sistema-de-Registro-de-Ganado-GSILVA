"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Corral } from "@/features/corrals/types";

const NONE = "__none__";

interface CorralSelectProps {
  corrals: Corral[];
  value: string;
  onValueChange: (value: string) => void;
  triggerClassName?: string;
}

function corralLabel(corral: Corral, fullLabel: string) {
  const occupancy = `${corral.animalesActuales}/${corral.capacity}`;
  return corral.capacidadDisponible > 0
    ? `${corral.name} (${occupancy})`
    : `${corral.name} (${occupancy}, ${fullLabel})`;
}

export function CorralSelect({
  corrals,
  value,
  onValueChange,
  triggerClassName,
}: CorralSelectProps) {
  const translate = useT();
  const items: Record<string, string> = { [NONE]: translate("Sin corral") };
  for (const corral of corrals)
    items[corral.id] = corralLabel(corral, translate("lleno"));

  return (
    <Select
      items={items}
      value={value || NONE}
      onValueChange={(next) =>
        onValueChange(!next || next === NONE ? "" : String(next))
      }
      itemToStringLabel={(item) => items[String(item)] ?? String(item ?? "")}
    >
      <SelectTrigger className={triggerClassName}>
        <SelectValue>
          {(selected: string | null) =>
            items[selected ?? NONE] ?? translate("Sin corral")
          }
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NONE}>
          <T text="Sin corral" />
        </SelectItem>
        {corrals.map((corral) => (
          <SelectItem
            key={corral.id}
            value={corral.id}
            disabled={corral.capacidadDisponible <= 0}
          >
            {corralLabel(corral, translate("lleno"))}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
