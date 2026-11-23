"use client";
import { useLocale } from "next-intl";
import { T, useT } from "@/i18n/LanguageProvider";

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
import {
  BREED_LABEL,
  CATEGORY_LABEL,
  COLOR_LABEL,
  STATUS_LABEL,
} from "@/features/herd/labels";
import type { AnimalStatus } from "@/features/herd/types";
import { formatCalendarDate } from "@/lib/utils";

const STATUS_BADGE_CLASS: Record<AnimalStatus, string> = {
  ACTIVE: "border-transparent bg-success text-success-foreground",
  SOLD: "border-transparent bg-secondary text-secondary-foreground",
  DEAD: "border-transparent bg-destructive/10 text-destructive",
  INACTIVE: "border-transparent bg-muted text-muted-foreground",
};

function Field({ label, value }: { label: string; value: string }) {
  const translate = useT();
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {translate(label)}
      </p>
      <p className="mt-1 text-sm">{value}</p>
    </div>
  );
}

export default function AnimalProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="px-6 py-8 text-sm text-muted-foreground">
          <T text="Cargando..." />
        </div>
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
    return (
      <div className="px-6 py-8 text-sm text-muted-foreground">
        <T text="Cargando la base local..." />
      </div>
    );
  }

  if (!id) {
    return (
      <div className="px-6 py-8 text-sm text-destructive">
        <T text="Falta el identificador del animal." />
      </div>
    );
  }

  return <AnimalProfileView id={id} />;
}

export function AnimalProfileView({ id, onBack, onEdit }: {
  id: string;
  onBack?: () => void;
  onEdit?: () => void;
}) {
  const locale = useLocale();
  const translate = useT();
  const { animal, isLoading, notFound } = useAnimal(id);

  if (isLoading) {
    return (
      <div className="px-6 py-8 text-sm text-muted-foreground">
        <T text="Cargando..." />
      </div>
    );
  }

  if (notFound || !animal) {
    return (
      <div className="px-6 py-8 text-sm text-destructive">
        <T text="No se encontró el animal." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <Button
        variant="ghost"
        type="button"
        onClick={onBack}
        render={onBack ? undefined : <Link href="/animals" />}
        nativeButton={Boolean(onBack)}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        <T text="Volver al listado" />
      </Button>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {animal.name || animal.tag}
          </h1>
          <div className="mt-2 flex items-center gap-2">
            <Badge
              variant="outline"
              className={STATUS_BADGE_CLASS[animal.status]}
            >
              {translate(STATUS_LABEL[animal.status])}
            </Badge>
            {animal.category && (
              <Badge variant="secondary">
                {translate(CATEGORY_LABEL[animal.category])}
              </Badge>
            )}
          </div>
        </div>
        <Button
          type="button"
          onClick={onEdit}
          render={onEdit ? undefined : <Link href={`/animals/edit?id=${animal.id}`} />}
          nativeButton={Boolean(onEdit)}
        >
          <Pencil className="h-4 w-4" />
          <T text="Editar" />
        </Button>
      </div>

      <Tabs defaultValue="general" className="mt-6">
        <TabsList>
          <TabsTrigger value="general">
            <T text="General" />
          </TabsTrigger>
          <TabsTrigger value="observations">
            <T text="Observaciones" />
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <Card>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={translate("Identificación")} value={animal.tag} />
              <Field label={translate("Nombre")} value={animal.name || "—"} />
              <Field
                label={translate("Sexo")}
                value={
                  animal.gender === "FEMALE"
                    ? translate("Hembra")
                    : translate("Macho")
                }
              />
              <Field
                label={translate("Categoría")}
                value={
                  animal.category
                    ? translate(CATEGORY_LABEL[animal.category])
                    : "—"
                }
              />
              <Field
                label={translate("Raza")}
                value={
                  animal.breed ? translate(BREED_LABEL[animal.breed]) : "—"
                }
              />
              <Field
                label={translate("Color")}
                value={
                  animal.color ? translate(COLOR_LABEL[animal.color]) : "—"
                }
              />
              <Field
                label={translate("Fecha de Nacimiento")}
                value={
                  animal.birthDate ? formatCalendarDate(animal.birthDate) : "—"
                }
              />
              <Field
                label={translate("Fecha de Registro")}
                value={new Date(animal.registerDate).toLocaleDateString(locale)}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="observations">
          <Card>
            <CardContent>
              <p className="text-sm">
                {animal.observation || translate("Sin observaciones.")}
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
