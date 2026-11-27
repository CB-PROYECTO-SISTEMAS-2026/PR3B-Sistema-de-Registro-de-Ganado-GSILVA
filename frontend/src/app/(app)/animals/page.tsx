"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import type { ColumnDef } from "@tanstack/react-table";
import {
  Activity,
  EllipsisVertical,
  Eye,
  Loader2,
  Pencil,
  Plus,
  ShoppingCart,
  Skull,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import Link from "next/link";
import { useContext, useMemo, useState } from "react";
import { StatCard } from "@/components/dashboard/StatCard";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DataTable } from "@/components/data-table/DataTable";
import { DataTablePagination } from "@/components/data-table/DataTablePagination";
import { DataTableToolbar } from "@/components/data-table/DataTableToolbar";
import { PowerSyncContext } from "@powersync/react";
import { AnimalProfileView } from "@/features/herd/components/AnimalProfileView";
import { EditAnimalForm } from "@/features/herd/components/EditAnimalForm";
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

type AnimalSelection = { id: string; mode: "detail" | "edit" };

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
  const [selected, setSelected] = useState<AnimalSelection | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<AnimalCategory | "">("");
  const [breed, setBreed] = useState<AnimalBreed | "">("");
  const [status, setStatus] = useState<AnimalStatus | "">("");
  const [page, setPage] = useState(1);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [deathAnimal, setDeathAnimal] = useState<Animal | null>(null);
  const [pendingDeactivate, setPendingDeactivate] = useState<Animal | null>(
    null,
  );
  const [isDeactivating, setIsDeactivating] = useState(false);

  const { list, summary, isLoading, error, refresh } = useAnimals({
    search: search || undefined,
    category: category || undefined,
    breed: breed || undefined,
    status: status || undefined,
    page,
    limit: PAGE_SIZE,
  });

  async function confirmDeactivate() {
    if (!db || !pendingDeactivate) return;
    setIsDeactivating(true);
    try {
      await deactivateAnimal(db, pendingDeactivate.id);
      setPendingDeactivate(null);
    } finally {
      setIsDeactivating(false);
    }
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
        cell: ({ row }) => (
          <div className="flex justify-end">
            <AnimalActionsMenu
              animal={row.original}
              onSelect={setSelected}
              onRegisterDeath={setDeathAnimal}
              onDeactivate={setPendingDeactivate}
            />
          </div>
        ),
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

  const animals = list?.items ?? [];

  if (selected?.mode === "detail") {
    return (
      <AnimalProfileView
        id={selected.id}
        onBack={() => setSelected(null)}
        onEdit={() => setSelected({ id: selected.id, mode: "edit" })}
      />
    );
  }

  if (selected?.mode === "edit") {
    return <EditAnimalForm id={selected.id} onBack={() => setSelected(null)} />;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-4">
        <div className="min-w-0">
          <h1 className="text-lg font-semibold tracking-tight sm:text-xl md:text-2xl">
            <T text="Gestión de Animales" />
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            <T text="Administra tu ganado y registra información detallada" />
          </p>
        </div>
        <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 md:flex md:w-auto md:flex-wrap">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 w-full text-xs sm:text-sm md:h-8 md:w-auto"
            onClick={() => setImportDialogOpen(true)}
          >
            <Upload className="h-4 w-4" />
            <span className="md:hidden">{translate("Carga Masiva")}</span>
            <span className="hidden md:inline">
              {translate("Carga Masiva Avanzada")}
            </span>
          </Button>
          <Button
            type="button"
            size="sm"
            className="h-8 w-full text-xs sm:text-sm md:h-8 md:w-auto"
            render={<Link href="/animals/new" />}
            nativeButton={false}
          >
            <Plus className="h-4 w-4" />
            <T text="Agregar Animal" />
          </Button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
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
            triggerClassName="w-full sm:w-[200px]"
          />

          <LabeledSelect<AnimalBreed>
            value={breed}
            onValueChange={(value) => {
              setPage(1);
              setBreed(value);
            }}
            options={BREED_LABEL}
            emptyLabel={translate("Todas las razas")}
            triggerClassName="w-full sm:w-[180px]"
          />

          <LabeledSelect<AnimalStatus>
            value={status}
            onValueChange={(value) => {
              setPage(1);
              setStatus(value);
            }}
            options={STATUS_LABEL}
            emptyLabel={translate("Todos los estados")}
            triggerClassName="w-full sm:w-[180px]"
          />
        </DataTableToolbar>

        {error && (
          <p className="px-4 pt-3 text-sm text-destructive">
            {translate(error)}
          </p>
        )}

        <div className="hidden overflow-x-auto md:block">
          <DataTable
            columns={columns}
            data={animals}
            isLoading={isLoading}
            emptyMessage="No hay animales que coincidan con la búsqueda."
          />
        </div>

        <div className="md:hidden">
          {isLoading ? (
            <p className="p-4 text-center text-sm text-muted-foreground">
              <T text="Cargando..." />
            </p>
          ) : animals.length === 0 ? (
            <p className="p-4 text-center text-sm text-muted-foreground">
              <T text="No hay animales que coincidan con la búsqueda." />
            </p>
          ) : (
            <ul className="divide-y">
              {animals.map((animal) => (
                <li key={animal.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {animal.name || animal.tag}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {animal.tag}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge
                        variant="outline"
                        className={STATUS_BADGE_CLASS[animal.status]}
                      >
                        {translate(STATUS_LABEL[animal.status])}
                      </Badge>
                      <AnimalActionsMenu
                        animal={animal}
                        onSelect={setSelected}
                        onRegisterDeath={setDeathAnimal}
                        onDeactivate={setPendingDeactivate}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs sm:text-sm">
                    <div>
                      <p className="text-[11px] text-muted-foreground sm:text-xs">
                        <T text="Categoría" />
                      </p>
                      <p>
                        {animal.category
                          ? translate(CATEGORY_LABEL[animal.category])
                          : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground sm:text-xs">
                        <T text="Raza" />
                      </p>
                      <p>
                        {animal.breed
                          ? translate(BREED_LABEL[animal.breed])
                          : "—"}
                      </p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-[11px] text-muted-foreground sm:text-xs">
                        <T text="Fecha de Nacimiento" />
                      </p>
                      <p>
                        {animal.birthDate
                          ? formatCalendarDate(animal.birthDate)
                          : "—"}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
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

      <AlertDialog
        open={pendingDeactivate !== null}
        onOpenChange={(open) => {
          if (!open && !isDeactivating) setPendingDeactivate(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive dark:bg-destructive/20 dark:text-destructive">
              <Trash2 />
            </AlertDialogMedia>
            <AlertDialogTitle>
              <T text="¿Dar de baja al animal?" />
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDeactivate ? (
                <>
                  <T text="El animal" />{" "}
                  <strong>
                    {pendingDeactivate.name || pendingDeactivate.tag}
                  </strong>{" "}
                  <T text="pasará a estado inactivo. El registro se conservará." />
                </>
              ) : (
                <T text="El registro se conservará con estado inactivo." />
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel variant="outline" disabled={isDeactivating}>
              <T text="Cancelar" />
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeactivating}
              onClick={(event) => {
                event.preventDefault();
                void confirmDeactivate();
              }}
            >
              {isDeactivating ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  {translate("Dando de baja...")}
                </>
              ) : (
                translate("Dar de baja")
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function AnimalActionsMenu({
  animal,
  onSelect,
  onRegisterDeath,
  onDeactivate,
}: {
  animal: Animal;
  onSelect: (selection: AnimalSelection) => void;
  onRegisterDeath: (animal: Animal) => void;
  onDeactivate: (animal: Animal) => void | Promise<void>;
}) {
  const translate = useT();
  const label = animal.name || animal.tag;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${translate("Acciones")} · ${label}`}
        title={translate("Acciones")}
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <EllipsisVertical className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuItem
          onClick={() => onSelect({ id: animal.id, mode: "detail" })}
        >
          <Eye />
          <T text="Ver" />
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => onSelect({ id: animal.id, mode: "edit" })}
        >
          <Pencil />
          <T text="Editar" />
        </DropdownMenuItem>
        {animal.status !== "DEAD" && (
          <DropdownMenuItem
            variant="destructive"
            onClick={() => onRegisterDeath(animal)}
          >
            <Skull />
            <T text="Registrar muerte" />
          </DropdownMenuItem>
        )}
        {animal.status !== "INACTIVE" && animal.status !== "DEAD" && (
          <DropdownMenuItem
            variant="destructive"
            onClick={() => {
              void onDeactivate(animal);
            }}
          >
            <Trash2 />
            <T text="Dar de baja" />
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
