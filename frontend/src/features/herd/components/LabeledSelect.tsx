"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const EMPTY = "__empty__";

interface LabeledSelectProps<T extends string> {
  value: T | "";
  onValueChange: (value: T | "") => void;
  options: Record<T, string>;
  emptyLabel: string;
  triggerClassName?: string;
}

export function LabeledSelect<T extends string>({
  value,
  onValueChange,
  options,
  emptyLabel,
  triggerClassName,
}: LabeledSelectProps<T>) {
  const items: Record<string, string> = { [EMPTY]: emptyLabel, ...options };

  return (
    <Select
      items={items}
      value={value || EMPTY}
      onValueChange={(next) =>
        onValueChange(!next || next === EMPTY ? "" : (next as T))
      }
      itemToStringLabel={(item) => items[String(item)] ?? String(item ?? "")}
    >
      <SelectTrigger className={triggerClassName}>
        <SelectValue>
          {(selected: string | null) => items[selected ?? EMPTY] ?? emptyLabel}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {Object.entries(items).map(([itemValue, label]) => (
          <SelectItem key={itemValue} value={itemValue}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
