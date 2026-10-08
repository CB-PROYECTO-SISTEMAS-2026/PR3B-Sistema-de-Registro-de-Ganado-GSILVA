"use client";

import { PowerSyncContext } from "@powersync/react";
import { ArrowLeft, Pencil } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useContext } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAnimal } from "@/features/herd/hooks/useAnimal";
import { BREED_LABEL, CATEGORY_LABEL, COLOR_LABEL, STATUS_LABEL } from "@/features/herd/labels";
import type { AnimalStatus } from "@/features/herd/types";
import { formatCalendarDate } from "@/lib/utils";

const STATUS_BADGE_CLASS: Record<AnimalStatus, string> = {
  ACTIVE: "border-transparent bg-success text-success-foreground",
  SOLD: "border-transparent bg-secondary text-secondary-foreground",
  DEAD: "border-transparent bg-destructive/10 text-destructive",
  INACTIVE: "border-transparent bg-muted text-muted-foreground",
};

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-sm">{value}</p>
    </div>
  );
}

export default function AnimalProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="px-6 py-8 text-sm text-muted-foreground">Cargando...</div>
      }
    >
      <AnimalProfilePageInner />
    </Suspense>
  );
}

function AnimalProfilePageInner() {
  const db = useContext(PowerSyncContext);
  const searchParams = useSearchParams();
  const id = searchParams.get("id") ?? "";

  if (!db) {
    return <div className="px-6 py-8 text-sm text-muted-foreground">Cargando la base local...</div>;
  }

  if (!id) {
    return <div className="px-6 py-8 text-sm text-destructive">Falta el identificador del animal.</div>;
  }

  return <AnimalProfileView id={id} />;
}

function AnimalProfileView({ id }: { id: string }) {
  const { animal, isLoading, notFound } = useAnimal(id);

  if (isLoading) {
    return <div className="px-6 py-8 text-sm text-muted-foreground">Cargando...</div>;
  }

  if (notFound || !animal) {
    return <div className="px-6 py-8 text-sm text-destructive">No se encontró el animal.</div>;
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <Link
        href="/animals"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver al listado
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {animal.name || animal.tag}
          </h1>
          <div className="mt-2 flex items-center gap-2">
            <Badge variant="outline" className={STATUS_BADGE_CLASS[animal.status]}>
              {STATUS_LABEL[animal.status]}
            </Badge>
            {animal.category && (
              <Badge variant="secondary">{CATEGORY_LABEL[animal.category]}</Badge>
            )}
          </div>
        </div>
        <Button
          type="button"
          render={<Link href={`/animals/edit?id=${animal.id}`} />}
          nativeButton={false}
        >
          <Pencil className="h-4 w-4" />
          Editar
        </Button>
      </div>

      <Tabs defaultValue="general" className="mt-6">
        <TabsList>
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="observations">Observaciones</TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <Card>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Identificación" value={animal.tag} />
              <Field label="Nombre" value={animal.name || "—"} />
              <Field label="Sexo" value={animal.gender === "FEMALE" ? "Hembra" : "Macho"} />
              <Field
                label="Categoría"
                value={animal.category ? CATEGORY_LABEL[animal.category] : "—"}
              />
              <Field label="Raza" value={animal.breed ? BREED_LABEL[animal.breed] : "—"} />
              <Field label="Color" value={animal.color ? COLOR_LABEL[animal.color] : "—"} />
              <Field
                label="Fecha de Nacimiento"
                value={animal.birthDate ? formatCalendarDate(animal.birthDate) : "—"}
              />
              <Field
                label="Fecha de Registro"
                value={new Date(animal.registerDate).toLocaleDateString()}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="observations">
          <Card>
            <CardContent>
              <p className="text-sm">{animal.observation || "Sin observaciones."}</p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
