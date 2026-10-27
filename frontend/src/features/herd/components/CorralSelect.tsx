"use client";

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

function corralLabel(corral: Corral) {
  const occupancy = `${corral.animalesActuales}/${corral.capacity}`;
  return corral.capacidadDisponible > 0
    ? `${corral.name} (${occupancy})`
    : `${corral.name} (${occupancy}, lleno)`;
}

export function CorralSelect({
  corrals,
  value,
  onValueChange,
  triggerClassName,
}: CorralSelectProps) {
  const items: Record<string, string> = { [NONE]: "Sin corral" };
  for (const corral of corrals) items[corral.id] = corralLabel(corral);

  return (
    <Select
      items={items}
      value={value || NONE}
      onValueChange={(next) => onValueChange(!next || next === NONE ? "" : String(next))}
      itemToStringLabel={(item) => items[String(item)] ?? String(item ?? "")}
    >
      <SelectTrigger className={triggerClassName}>
        <SelectValue>
          {(selected: string | null) => items[selected ?? NONE] ?? "Sin corral"}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NONE}>Sin corral</SelectItem>
        {corrals.map((corral) => (
          <SelectItem
            key={corral.id}
            value={corral.id}
            disabled={corral.capacidadDisponible <= 0}
          >
            {corralLabel(corral)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
