"use client";
import { T } from "@/i18n/LanguageProvider";

import { Button } from "@/components/ui/button";

interface DataTablePaginationProps {
  shown: number;
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  itemLabel?: string;
}

export function DataTablePagination({
  shown,
  total,
  page,
  pageSize,
  onPageChange,
  itemLabel = "resultados",
}: DataTablePaginationProps) {
  return (
    <div className="flex flex-col gap-3 border-t p-4 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
      <span>
        <T text="Mostrando" /> {shown} <T text="de" /> {total}{" "}
        <T text={itemLabel} />
      </span>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="flex-1 sm:flex-none"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <T text="Anterior" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="flex-1 sm:flex-none"
          disabled={page * pageSize >= total}
          onClick={() => onPageChange(page + 1)}
        >
          <T text="Siguiente" />
        </Button>
      </div>
    </div>
  );
}
