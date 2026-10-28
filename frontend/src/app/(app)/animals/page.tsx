"use client";
import { T, useT } from "@/i18n/LanguageProvider";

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
import { PowerSyncContext } from "@powersync/react";
import { BulkImportDialog } from "@/features/herd/components/BulkImportDialog";
import { LabeledSelect } from "@/features/herd/components/LabeledSelect";
import { RegisterDeathDialog } from "@/features/herd/components/RegisterDeathDialog";
import { deactivateAnimal } from "@/features/herd/db";
import { useAnimals } from "@/features/herd/hooks/useAnimals";
import {
  BREED_LABEL,
  CATEGORY_LABEL,
  STATUS_LABEL,
} from "@/features/herd/labels";
import type {
  Animal,
  AnimalBreed,
  AnimalCategory,
  AnimalStatus,
} from "@/features/herd/types";
import { formatCalendarDate } from "@/lib/utils";

const PAGE_SIZE = 10;

const STATUS_BADGE_CLASS: Record<AnimalStatus, string> = {
  ACTIVE: "border-transparent bg-success text-success-foreground",
  SOLD: "border-transparent bg-secondary text-secondary-foreground",
  DEAD: "border-transparent bg-destructive/10 text-destructive",
  INACTIVE: "border-transparent bg-muted text-muted-foreground",
};

export default function AnimalsPage() {
  const db = useContext(PowerSyncContext);

  if (!db) {
    return (
      <div className="mx-auto max-w-7xl px-6 py-8 text-sm text-muted-foreground">
        <T text="Cargando la base local…" />
      </div>
    );
  }

  return <AnimalsLocalView />;
}

function AnimalsLocalView() {
  const translate = useT();
  const db = useContext(PowerSyncContext);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<AnimalCategory | "">("");
  const [breed, setBreed] = useState<AnimalBreed | "">("");
  const [status, setStatus] = useState<AnimalStatus | "">("");
  const [page, setPage] = useState(1);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [deathAnimal, setDeathAnimal] = useState<Animal | null>(null);

  const { list, summary, isLoading, error, refresh } = useAnimals({
    search: search || undefined,
    category: category || undefined,
    breed: breed || undefined,
    status: status || undefined,
    page,
    limit: PAGE_SIZE,
  });

  async function handleDeactivate(animal: Animal) {
    if (!db) return;
    if (
      !confirm(
        `¿Dar de baja al animal ${animal.tag}? El registro se conservará con estado inactivo.`,
      )
    ) {
      return;
    }
    await deactivateAnimal(db, animal.id);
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
            <Badge variant="secondary">
              {translate(CATEGORY_LABEL[value])}
            </Badge>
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
          return value ? translate(BREED_LABEL[value]) : "—";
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
              {translate(STATUS_LABEL[value])}
            </Badge>
          );
        },
      },
      {
        header: () => (
          <div className="text-right">
            <T text="Acciones" />
          </div>
        ),
        id: "actions",
        cell: ({ row }) => {
          const animal = row.original;
          return (
            <div className="flex items-center justify-end gap-1">
              <Link
                href={`/animals/detail?id=${animal.id}`}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
                title={translate("Ver")}
              >
                <Eye className="h-4 w-4" />
              </Link>
              <Link
                href={`/animals/edit?id=${animal.id}`}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
                title={translate("Editar")}
              >
                <Pencil className="h-4 w-4" />
              </Link>
              {animal.status !== "DEAD" && (
                <button
                  type="button"
                  onClick={() => setDeathAnimal(animal)}
                  className="rounded-md p-1.5 text-destructive hover:bg-destructive/10"
                  title={translate("Registrar muerte")}
                >
                  <Skull className="h-4 w-4" />
                </button>
              )}
              {animal.status !== "INACTIVE" && animal.status !== "DEAD" && (
                <button
                  type="button"
                  onClick={() => handleDeactivate(animal)}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
                  title={translate("Dar de baja")}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
                title={translate("Más opciones")}
              >
                <SettingsIcon className="h-4 w-4" />
              </button>
            </div>
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [translate],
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
            <T text="Gestión de Animales" />
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            <T text="Administra tu ganado y registra información detallada" />
          </p>
        </div>
        <div className="flex gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => setImportDialogOpen(true)}
          >
            <Upload className="h-4 w-4" />
            <T text="Carga Masiva Avanzada" />
          </Button>
          <Button
            type="button"
            render={<Link href="/animals/new" />}
            nativeButton={false}
          >
            <Plus className="h-4 w-4" />
            <T text="Agregar Animal" />
          </Button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label={translate("Animales Activos")}
          value={summary?.active ?? "—"}
          icon={Activity}
        />
        <StatCard
          label={translate("Hembra")}
          value={summary?.female ?? "—"}
          detail={summary ? `${femalePct}%` : undefined}
          icon={User}
        />
        <StatCard
          label={translate("Macho")}
          value={summary?.male ?? "—"}
          detail={summary ? `${malePct}%` : undefined}
          icon={User}
        />
        <StatCard
          label={translate("Vendido")}
          value={summary?.sold ?? "—"}
          icon={ShoppingCart}
        />
        <StatCard
          label={translate("Muerto")}
          value={summary?.dead ?? "—"}
          icon={Skull}
        />
      </div>

      <Card className="mt-6 gap-0 py-0">
        <CardHeader className="border-b py-4">
          <CardTitle>
            <T text="Listado de Animales" />
          </CardTitle>
        </CardHeader>

        <DataTableToolbar
          searchValue={search}
          onSearchChange={(value) => {
            setPage(1);
            setSearch(value);
          }}
          searchPlaceholder="Buscar por nombre o ID..."
        >
          <LabeledSelect<AnimalCategory>
            value={category}
            onValueChange={(value) => {
              setPage(1);
              setCategory(value);
            }}
            options={CATEGORY_LABEL}
            emptyLabel={translate("Todas las categorías")}
            triggerClassName="w-[200px]"
          />

          <LabeledSelect<AnimalBreed>
            value={breed}
            onValueChange={(value) => {
              setPage(1);
              setBreed(value);
            }}
            options={BREED_LABEL}
            emptyLabel={translate("Todas las razas")}
            triggerClassName="w-[180px]"
          />

          <LabeledSelect<AnimalStatus>
            value={status}
            onValueChange={(value) => {
              setPage(1);
              setStatus(value);
            }}
            options={STATUS_LABEL}
            emptyLabel={translate("Todos los estados")}
            triggerClassName="w-[180px]"
          />
        </DataTableToolbar>

        {error && (
          <p className="px-4 pt-3 text-sm text-destructive">
            {translate(error)}
          </p>
        )}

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
      <RegisterDeathDialog
        animal={deathAnimal}
        open={deathAnimal !== null}
        onOpenChange={(open) => {
          if (!open) setDeathAnimal(null);
        }}
      />
    </div>
  );
}
