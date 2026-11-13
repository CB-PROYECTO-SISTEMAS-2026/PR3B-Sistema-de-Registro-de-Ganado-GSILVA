"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { EllipsisVertical, Pencil, Trash2, Warehouse } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress, ProgressValue } from "@/components/ui/progress";
import type { Corral } from "../types";

interface CorralListItemProps {
  corral: Corral;
  onEdit?: (corral: Corral) => void;
  onDeactivate?: (corral: Corral) => void;
}

export function CorralListItem({
  corral,
  onEdit,
  onDeactivate,
}: CorralListItemProps) {
  const translate = useT();
  const percent = Math.min(100, Math.max(0, corral.ocupacionPorcentaje));

  return (
    <Collapsible defaultOpen={false} className="rounded-xl border bg-card">
      <div className="flex items-center gap-3 px-4 py-3">
        <CollapsibleTrigger className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Warehouse className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{corral.name}</span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
              <span>
                {corral.animalesActuales}{" "}
                {corral.animalesActuales === 1
                  ? "animal"
                  : translate("animales")}
              </span>
              <span>
                <T text="Capacidad" /> {corral.capacity}
              </span>
              <span>
                {corral.size} <T text="ha" />
              </span>
            </span>
          </span>
          <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
            {percent}
            <T text="% ocupado" />
          </span>
        </CollapsibleTrigger>
        <div
          onClick={(event) => event.stopPropagation()}
          onPointerDown={(event) => event.stopPropagation()}
        >
          {(onEdit || onDeactivate) && <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`Opciones de ${corral.name}`}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <EllipsisVertical className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-36">
              {onEdit && <DropdownMenuItem onClick={() => onEdit(corral)}>
                <Pencil />
                <T text="Editar" />
              </DropdownMenuItem>}
              {onDeactivate && <DropdownMenuItem
                variant="destructive"
                onClick={() => onDeactivate(corral)}
              >
                <Trash2 />
                <T text="Eliminar" />
              </DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>}
        </div>
      </div>
      <CollapsibleContent className="border-t px-4 py-3">
        <Progress value={percent} className="gap-2">
          <div className="flex w-full items-center justify-between text-xs text-muted-foreground">
            <span>
              {corral.animalesActuales} / {corral.capacity} ({percent}%)
            </span>
            <ProgressValue />
          </div>
        </Progress>
        <div className="mt-3 flex flex-wrap gap-4 text-sm">
          <p>
            <span className="font-medium">{corral.females}</span>{" "}
            <span className="text-muted-foreground">
              <T text="hembras" />
            </span>
          </p>
          <p>
            <span className="font-medium">{corral.males}</span>{" "}
            <span className="text-muted-foreground">
              <T text="machos" />
            </span>
          </p>
          <p className="text-muted-foreground">
            {corral.capacidadDisponible}
            <T text="espacios libres" />
          </p>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
