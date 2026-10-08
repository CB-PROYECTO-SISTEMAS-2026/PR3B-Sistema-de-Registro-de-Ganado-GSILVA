import type { AnimalRecord } from "@/lib/powersync/schema";
import type { Animal, AnimalBreed, AnimalCategory, AnimalStatus } from "./types";

export function toAnimal(row: AnimalRecord): Animal {
  return {
    id: row.id,
    tag: row.tag ?? "",
    name: row.name,
    gender: row.gender as Animal["gender"],
    color: (row.color as Animal["color"]) ?? null,
    category: (row.category as AnimalCategory | null) ?? null,
    breed: (row.breed as AnimalBreed | null) ?? null,
    birthDate: row.birthDate,
    observation: row.observation,
    status: (row.status as AnimalStatus) || "ACTIVE",
    registerDate: row.registerDate ?? "",
    updateDate: row.updateDate ?? "",
    currentCorralId: row.currentCorralId,
  };
}
