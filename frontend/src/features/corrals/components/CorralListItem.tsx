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
  const animalsLabel =
    corral.animalesActuales === 1
      ? "1 animal"
      : `${corral.animalesActuales} ${translate("animales")}`;
  const metaLabel = `${animalsLabel} · ${translate("Capacidad")} ${corral.capacity} · ${corral.size} ${translate("ha")}`;

  const occupancyBadge = (
    <span className="inline-flex shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-primary sm:text-xs">
      {percent}
      {translate("% ocupado")}
    </span>
  );

  return (
    <Collapsible defaultOpen={false} className="rounded-xl border bg-card">
      <div className="flex items-start gap-1 px-3 py-3 sm:gap-2 sm:px-4">
        <CollapsibleTrigger className="flex w-full min-w-0 flex-1 flex-col gap-2 text-left">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground sm:size-10">
              <Warehouse className="size-4 sm:size-5" />
            </span>
            <span className="min-w-0 flex-1 overflow-hidden">
              <span className="block truncate text-sm font-medium sm:text-base">
                {corral.name}
              </span>
              <span className="mt-0.5 block truncate text-[11px] text-muted-foreground sm:text-xs">
                {metaLabel}
              </span>
            </span>
            <span className="hidden shrink-0 md:inline-flex">{occupancyBadge}</span>
          </div>
          <span className="md:hidden">{occupancyBadge}</span>
        </CollapsibleTrigger>

        <div
          className="shrink-0"
          onClick={(event) => event.stopPropagation()}
          onPointerDown={(event) => event.stopPropagation()}
        >
          {(onEdit || onDeactivate) && (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`Opciones de ${corral.name}`}
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <EllipsisVertical className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-36">
                {onEdit && (
                  <DropdownMenuItem onClick={() => onEdit(corral)}>
                    <Pencil />
                    <T text="Editar" />
                  </DropdownMenuItem>
                )}
                {onDeactivate && (
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => onDeactivate(corral)}
                  >
                    <Trash2 />
                    <T text="Eliminar" />
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      <CollapsibleContent className="border-t px-3 py-3 sm:px-4">
        <Progress value={percent} className="gap-2">
          <div className="flex w-full items-center justify-between text-xs text-muted-foreground">
            <span>
              {corral.animalesActuales} / {corral.capacity} ({percent}%)
            </span>
            <ProgressValue />
          </div>
        </Progress>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs sm:text-sm">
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
            {corral.capacidadDisponible}{" "}
            <T text="espacios libres" />
          </p>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
