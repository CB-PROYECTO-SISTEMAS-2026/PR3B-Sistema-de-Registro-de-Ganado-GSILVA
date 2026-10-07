"use client";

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
    <div className="flex items-center justify-between border-t p-4 text-sm text-muted-foreground">
      <span>
        Mostrando {shown} de {total} {itemLabel}
      </span>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Anterior
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page * pageSize >= total}
          onClick={() => onPageChange(page + 1)}
        >
          Siguiente
        </Button>
      </div>
    </div>
  );
}
