"use client";

import type { ColumnDef } from "@tanstack/react-table";
import {
  Activity,
  Eye,
  Pencil,
  Plus,
  Settings as SettingsIcon,
  ShoppingCart,
  Skull,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import Link from "next/link";
import { useContext, useMemo, useState } from "react";
import { StatCard } from "@/components/dashboard/StatCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable } from "@/components/data-table/DataTable";
import { DataTablePagination } from "@/components/data-table/DataTablePagination";
import { DataTableToolbar } from "@/components/data-table/DataTableToolbar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PowerSyncContext } from "@powersync/react";
import { BulkImportDialog } from "@/features/herd/components/BulkImportDialog";
import { deleteAnimal } from "@/features/herd/db";
import { useAnimals } from "@/features/herd/hooks/useAnimals";
import { BREED_LABEL, CATEGORY_LABEL, STATUS_LABEL } from "@/features/herd/labels";
import type { Animal, AnimalBreed, AnimalCategory, AnimalStatus } from "@/features/herd/types";
import { formatCalendarDate } from "@/lib/utils";

const PAGE_SIZE = 10;
const ALL = "all";

const STATUS_BADGE_CLASS: Record<AnimalStatus, string> = {
  ACTIVE: "border-transparent bg-success text-success-foreground",
  SOLD: "border-transparent bg-secondary text-secondary-foreground",
  DEAD: "border-transparent bg-destructive/10 text-destructive",
};

export default function AnimalsPage() {
  const db = useContext(PowerSyncContext);

  if (!db) {
    return (
      <div className="mx-auto max-w-7xl px-6 py-8 text-sm text-muted-foreground">
        Cargando la base local…
      </div>
    );
  }

  return <AnimalsLocalView />;
}

function AnimalsLocalView() {
  const db = useContext(PowerSyncContext);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<AnimalCategory | "">("");
  const [breed, setBreed] = useState<AnimalBreed | "">("");
  const [status, setStatus] = useState<AnimalStatus | "">("");
  const [page, setPage] = useState(1);
  const [importDialogOpen, setImportDialogOpen] = useState(false);

  const { list, summary, isLoading, error, refresh } = useAnimals({
    search: search || undefined,
    category: category || undefined,
    breed: breed || undefined,
    status: status || undefined,
    page,
    limit: PAGE_SIZE,
  });

  async function handleDelete(animal: Animal) {
    if (!db) return;
    if (!confirm(`¿Eliminar el animal ${animal.tag}?`)) return;
    await deleteAnimal(db, animal.id);
  }

  const columns = useMemo<ColumnDef<Animal>[]>(
    () => [
      {
        header: "Nombre",
        accessorFn: (row) => row.name || row.tag,
        id: "name",
        cell: ({ getValue }) => (
          <span className="font-medium">{getValue<string>()}</span>
        ),
      },
      {
        header: "Identificación",
        accessorKey: "tag",
        cell: ({ getValue }) => (
          <span className="text-muted-foreground">{getValue<string>()}</span>
        ),
      },
      {
        header: "Categoría",
        accessorKey: "category",
        cell: ({ getValue }) => {
          const value = getValue<Animal["category"]>();
          return value ? (
            <Badge variant="secondary">{CATEGORY_LABEL[value]}</Badge>
          ) : (
            <span className="text-muted-foreground">—</span>
          );
        },
      },
      {
        header: "Raza",
        accessorKey: "breed",
        cell: ({ getValue }) => {
          const value = getValue<AnimalBreed | null>();
          return value ? BREED_LABEL[value] : "—";
        },
      },
      {
        header: "Fecha de Nacimiento",
        accessorKey: "birthDate",
        cell: ({ getValue }) => {
          const value = getValue<string | null>();
          return value ? formatCalendarDate(value) : "—";
        },
      },
      {
        header: "Estado",
        accessorKey: "status",
        cell: ({ getValue }) => {
          const value = getValue<AnimalStatus>();
          return (
            <Badge variant="outline" className={STATUS_BADGE_CLASS[value]}>
              {STATUS_LABEL[value]}
            </Badge>
          );
        },
      },
      {
        header: () => <div className="text-right">Acciones</div>,
        id: "actions",
        cell: ({ row }) => {
          const animal = row.original;
          return (
            <div className="flex items-center justify-end gap-1">
              <Link
                href={`/animals/${animal.id}`}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
                title="Ver"
              >
                <Eye className="h-4 w-4" />
              </Link>
              <Link
                href={`/animals/${animal.id}/edit`}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
                title="Editar"
              >
                <Pencil className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={() => handleDelete(animal)}
                className="rounded-md p-1.5 text-destructive hover:bg-destructive/10"
                title="Eliminar"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
                title="Más opciones"
              >
                <SettingsIcon className="h-4 w-4" />
              </button>
            </div>
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const total = list?.total ?? 0;
  const femalePct =
    summary && summary.active > 0
      ? Math.round((summary.female / summary.active) * 100)
      : 0;
  const malePct =
    summary && summary.active > 0
      ? Math.round((summary.male / summary.active) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Gestión de Animales
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Administra tu ganado y registra información detallada
          </p>
        </div>
        <div className="flex gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => setImportDialogOpen(true)}
          >
            <Upload className="h-4 w-4" />
            Carga Masiva Avanzada
          </Button>
          <Button type="button" render={<Link href="/animals/new" />} nativeButton={false}>
            <Plus className="h-4 w-4" />
            Agregar Animal
          </Button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Animales Activos" value={summary?.active ?? "—"} icon={Activity} />
        <StatCard
          label="Hembra"
          value={summary?.female ?? "—"}
          detail={summary ? `${femalePct}%` : undefined}
          icon={User}
        />
        <StatCard
          label="Macho"
          value={summary?.male ?? "—"}
          detail={summary ? `${malePct}%` : undefined}
          icon={User}
        />
        <StatCard label="Vendido" value={summary?.sold ?? "—"} icon={ShoppingCart} />
        <StatCard label="Muerto" value={summary?.dead ?? "—"} icon={Skull} />
      </div>

      <Card className="mt-6 gap-0 py-0">
        <CardHeader className="border-b py-4">
          <CardTitle>Listado de Animales</CardTitle>
        </CardHeader>

        <DataTableToolbar
          searchValue={search}
          onSearchChange={(value) => {
            setPage(1);
            setSearch(value);
          }}
          searchPlaceholder="Buscar por nombre o ID..."
        >
          <Select
            value={category || ALL}
            onValueChange={(value) => {
              setPage(1);
              setCategory(value === ALL ? "" : (value as AnimalCategory));
            }}
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Todas las categorías" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todas las categorías</SelectItem>
              {Object.entries(CATEGORY_LABEL).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={breed || ALL}
            onValueChange={(value) => {
              setPage(1);
              setBreed(value === ALL ? "" : (value as AnimalBreed));
            }}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Todas las razas" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todas las razas</SelectItem>
              {Object.entries(BREED_LABEL).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={status || ALL}
            onValueChange={(value) => {
              setPage(1);
              setStatus(value === ALL ? "" : (value as AnimalStatus));
            }}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Todos los estados" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todos los estados</SelectItem>
              {Object.entries(STATUS_LABEL).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </DataTableToolbar>

        {error && <p className="px-4 pt-3 text-sm text-destructive">{error}</p>}

        <div className="overflow-x-auto">
          <DataTable
            columns={columns}
            data={list?.items ?? []}
            isLoading={isLoading}
            emptyMessage="No hay animales que coincidan con la búsqueda."
          />
        </div>

        <DataTablePagination
          shown={list?.items.length ?? 0}
          total={total}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          itemLabel="animales"
        />
      </Card>

      <BulkImportDialog
        open={importDialogOpen}
        onOpenChange={setImportDialogOpen}
        onImported={refresh}
      />
    </div>
  );
}
