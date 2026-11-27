"use client";

import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { T, useT } from "@/i18n/LanguageProvider";

export const CLIENT_LIST_PAGE_SIZE = 10;

export function SearchField({
  value,
  onChange,
  placeholder,
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  "aria-label"?: string;
}) {
  const translate = useT();
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel ?? translate("Buscar")}
        className="h-10 truncate pl-9"
      />
    </div>
  );
}

export function SimplePagination({
  page,
  pageSize = CLIENT_LIST_PAGE_SIZE,
  total,
  onPageChange,
}: {
  page: number;
  pageSize?: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;

  const safePage = Math.min(Math.max(1, page), totalPages);
  const from = (safePage - 1) * pageSize + 1;
  const to = Math.min(safePage * pageSize, total);

  return (
    <div className="flex flex-col gap-3 border-t p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
      <p className="text-center text-xs text-muted-foreground sm:text-left sm:text-sm">
        <T text="Mostrando" /> {from}–{to} <T text="de" /> {total}
      </p>
      <div className="grid grid-cols-3 items-center gap-2 sm:flex sm:justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9"
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
        >
          <ChevronLeft className="size-4" />
          <span className="hidden sm:inline">
            <T text="Anterior" />
          </span>
        </Button>
        <p className="text-center text-xs font-medium sm:min-w-20 sm:text-sm">
          {safePage} / {totalPages}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9 justify-self-end"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
        >
          <span className="hidden sm:inline">
            <T text="Siguiente" />
          </span>
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}

export function paginateItems<T>(items: T[], page: number, pageSize = CLIENT_LIST_PAGE_SIZE) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    pageItems: items.slice(start, start + pageSize),
    totalPages,
    safePage,
  };
}
