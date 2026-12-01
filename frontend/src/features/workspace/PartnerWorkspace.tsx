"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Eye, Download } from "lucide-react";
import { T } from "@/i18n/LanguageProvider";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { apiFetch, ApiError } from "@/lib/api/client";
import { downloadFile } from "@/lib/api/files";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogPopup,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

type Row = Record<string, unknown>;
type Column = [string, string];
interface Section {
  title: string;
  rows: Row[];
  columns: Column[];
  detailPath?: string;
}
interface ReadView {
  title: string;
  sections: Section[];
  metrics?: Row;
}
const activityColumns: Column[] = [
  ["title", "Título"],
  ["description", "Descripción"],
  ["priority", "Prioridad"],
  ["status", "Estado"],
  ["expirationDate", "Vencimiento"],
  ["User_Activity_responsibleIdToUser.firstName", "Responsable"],
];
const corralColumns: Column[] = [
  ["name", "Nombre"],
  ["size", "Superficie"],
  ["capacity", "Capacidad"],
  ["status", "Estado"],
];
const labels: Record<string, string> = {
  ACTIVE: "Activo",
  INACTIVE: "Inactivo",
  PENDING: "Pendiente",
  COMPLETED: "Completada",
  CANCELLED: "Cancelada",
  DEAD: "Muerto",
  SOLD: "Vendido",
  MALE: "Macho",
  FEMALE: "Hembra",
  HIGH: "Alta",
  MEDIUM: "Media",
  LOW: "Baja",
  INCOME: "Ingreso",
  EXPENSE: "Gasto",
  OWNER: "Administrador",
  PARTNER: "Socio",
  WORKER: "Trabajador",
  VETERINARIAN: "Trabajador",
};
function valueAt(row: Row, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>(
      (value, key) =>
        value && typeof value === "object" ? (value as Row)[key] : undefined,
      row,
    );
}
function text(value: unknown): string {
  if (value === null || value === undefined || value === "") return "Sin datos";
  if (typeof value === "boolean") return value ? "Sí" : "No";
  if (typeof value === "object") {
    const item = value as Row;
    if ("used" in item && "limit" in item)
      return `${text(item.used)} / ${item.limit === null ? "Sin límite" : text(item.limit)}`;
    return typeof item.name === "string" ? item.name : "Ver detalle";
  }
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value))
    return value.slice(0, 10);
  return labels[String(value)] ?? String(value);
}
async function readView(token: string, pathname: string): Promise<ReadView> {
  const get = <R,>(path: string) => apiFetch<R>(path, { token });
  if (pathname === "/dashboard") {
    const result = await get<{
      metrics: Row;
      tasks: { all: Row[] };
      corrals: Row[];
    }>("/dashboard/summary");
    return {
      title: "Tablero de la granja",
      metrics: {
        "Total de animales": result.metrics.totalAnimals,
        "Actividades pendientes": result.metrics.pendingActivities,
      },
      sections: [
        {
          title: "Actividades recientes",
          rows: result.tasks.all,
          columns: activityColumns,
        },
        { title: "Corrales", rows: result.corrals, columns: corralColumns },
      ],
    };
  }
  if (pathname === "/animals") {
    const rows: Row[] = [];
    let page = 1;
    while (true) {
      const result = await get<{ items: Row[]; total: number }>(
        `/animals?page=${page++}&limit=100`,
      );
      rows.push(...result.items);
      if (!result.items.length || rows.length >= result.total) break;
    }
    return {
      title: "Animales",
      sections: [
        {
          title: "Rodeo de la granja",
          rows,
          detailPath: "/animals",
          columns: [
            ["tag", "Caravana"],
            ["name", "Nombre"],
            ["gender", "Sexo"],
            ["breed", "Raza"],
            ["category", "Categoría"],
            ["birthDate", "Nacimiento"],
            ["status", "Estado"],
          ],
        },
      ],
    };
  }
  if (pathname.startsWith("/animals/"))
    return {
      title: "Detalle del animal",
      sections: [
        {
          title: "Animal",
          rows: [
            await get<Row>(
              `/animals/${encodeURIComponent(pathname.split("/").at(-1)!)}`,
            ),
          ],
          columns: [
            ["tag", "Caravana"],
            ["name", "Nombre"],
            ["status", "Estado"],
          ],
        },
      ],
    };
  if (pathname === "/corrales") {
    const result = await get<{ items: Row[] }>("/corrales");
    return {
      title: "Corrales",
      sections: [
        {
          title: "Corrales de la granja",
          rows: result.items,
          columns: corralColumns,
          detailPath: "/corrales",
        },
      ],
    };
  }
  if (pathname === "/activities")
    return {
      title: "Actividades",
      sections: [
        {
          title: "Todas las actividades de la granja",
          rows: await get<Row[]>("/activities"),
          columns: activityColumns,
        },
      ],
    };
  if (pathname === "/users")
    return {
      title: "Usuarios",
      sections: [
        {
          title: "Personal de la granja",
          rows: await get<Row[]>("/users"),
          columns: [
            ["firstName", "Nombre"],
            ["lastName", "Apellido"],
            ["email", "Correo"],
            ["role", "Rol"],
            ["status", "Estado"],
          ],
        },
      ],
    };
  if (pathname === "/novedades") {
    const rows: Row[] = [];
    let page = 1;
    while (true) {
      const result = await get<{ items: Row[]; total: number }>(
        `/novedades?page=${page++}&limit=100`,
      );
      rows.push(...result.items);
      if (!result.items.length || rows.length >= result.total) break;
    }
    return {
      title: "Novedades",
      sections: [
        {
          title: "Novedades de la granja",
          rows,
          columns: [
            ["title", "Título"],
            ["type", "Tipo"],
            ["description", "Descripción"],
            ["location", "Lugar"],
            ["registerDate", "Fecha"],
          ],
        },
      ],
    };
  }
  if (pathname === "/finanzas")
    return {
      title: "Finanzas",
      sections: [
        {
          title: "Ingresos y gastos registrados",
          rows: await get<Row[]>("/finanzas/movimientos"),
          detailPath: "/finanzas/movimientos",
          columns: [
            ["date", "Fecha"],
            ["type", "Tipo"],
            ["category", "Categoría"],
            ["amount", "Importe"],
            ["currency", "Moneda"],
            ["description", "Descripción"],
          ],
        },
      ],
    };
  if (pathname === "/settings") {
    const [settings, vaccines] = await Promise.all([
      get<Row>("/farm-settings"),
      get<Row[] | { items: Row[] }>("/farm-settings/vaccines"),
    ]);
    return {
      title: "Configuración de la granja",
      sections: [
        {
          title: "Preferencias de la granja",
          rows: [settings],
          columns: [
            ["farmName", "Nombre"],
            ["defaultLocale", "Idioma"],
            ["version", "Versión"],
          ],
        },
        {
          title: "Catálogo de vacunas",
          rows: Array.isArray(vaccines) ? vaccines : vaccines.items,
          columns: [
            ["name", "Vacuna"],
            ["lot", "Lote"],
            ["dose", "Dosis"],
            ["administrationRoute", "Vía"],
            ["obligatory", "Obligatoria"],
            ["status", "Estado"],
          ],
        },
      ],
    };
  }
  if (pathname === "/subscription") {
    const result = await get<{
      plan: Row;
      subscription: Row | null;
      usage: Row;
    }>("/billing/me");
    return {
      title: "Suscripción",
      sections: [
        {
          title: "Plan actual",
          rows: [result.plan],
          columns: [
            ["name", "Plan"],
            ["monthPrice", "Precio mensual"],
            ["yearPrice", "Precio anual"],
          ],
        },
        {
          title: "Estado y uso",
          rows: [{ ...result.subscription, ...result.usage }],
          columns: [
            ["status", "Estado"],
            ["billingPeriod", "Período"],
            ["animals", "Animales"],
            ["users", "Usuarios"],
            ["corrals", "Corrales"],
          ],
        },
      ],
    };
  }
  if (pathname === "/chat") {
    const result = await get<{ items: Row[] }>("/chat/conversations");
    return {
      title: "Historial del asistente",
      sections: [
        {
          title: "Conversaciones del administrador",
          rows: result.items,
          detailPath: "/chat/conversations",
          columns: [
            ["title", "Conversación"],
            ["registerDate", "Fecha"],
            ["messageCount", "Mensajes"],
          ],
        },
      ],
    };
  }
  return { title: "Consulta de la granja", sections: [] };
}

export function PartnerWorkspace({
  pathname,
  children,
}: {
  pathname: string;
  children: ReactNode;
}) {
  return (
    <div data-partner-read-only="true">
      <div
        role="status"
        className="flex flex-wrap items-start gap-x-2 gap-y-1 border-b bg-primary/5 px-3 py-3 text-xs sm:items-center sm:px-6 sm:text-sm"
      >
        <Eye className="h-4 w-4" />
        <T text="Socio · Solo lectura" />
        <span className="basis-full text-muted-foreground sm:basis-auto">
          <T text="Puedes consultar la granja; no puedes modificar datos." />
        </span>
      </div>
      {["/reports", "/achievements"].includes(pathname) ? (
        children
      ) : (
        <PartnerReadView key={pathname} pathname={pathname} />
      )}
    </div>
  );
}
function PartnerReadView({ pathname }: { pathname: string }) {
  const { token } = useAuth();
  const [view, setView] = useState<ReadView | null>(null);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    readView(token, pathname)
      .then((result) => {
        if (!cancelled) {
          setView(result);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled)
          setError(
            err instanceof ApiError
              ? err.message
              : "No se pudo cargar la información.",
          );
      });
    return () => {
      cancelled = true;
    };
  }, [token, pathname, refresh]);
  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 p-3 sm:space-y-5 sm:p-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <h1 className="break-words text-2xl font-semibold sm:text-3xl">
          <T text={view?.title ?? "Consulta de la granja"} />
        </h1>
        <Button
          variant="outline"
          className="w-full sm:w-auto"
          onClick={() => setRefresh((value) => value + 1)}
        >
          <T text="Actualizar" />
        </Button>
      </header>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {!view && !error && (
        <p role="status">
          <T text="Cargando..." />
        </p>
      )}
      {view?.metrics && (
        <div className="grid gap-4 sm:grid-cols-2">
          {Object.entries(view.metrics).map(([label, value]) => (
            <article key={label} className="rounded-lg border bg-card p-5">
              <p className="text-sm text-muted-foreground">
                <T text={label} />
              </p>
              <p className="text-3xl font-semibold">{text(value)}</p>
            </article>
          ))}
        </div>
      )}
      {view?.sections.map((section) => (
        <ReadTable key={section.title} section={section} />
      ))}
    </div>
  );
}
function ReadTable({ section }: { section: Section }) {
  const { token } = useAuth();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Row | null>(null);
  const [error, setError] = useState("");
  const rows = section.rows.filter((row) =>
    JSON.stringify(row)
      .toLocaleLowerCase()
      .includes(search.toLocaleLowerCase()),
  );
  async function detail(row: Row) {
    try {
      setError("");
      setSelected(
        section.detailPath && token
          ? await apiFetch<Row>(
              `${section.detailPath}/${encodeURIComponent(String(row.id))}`,
              { token },
            )
          : row,
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo consultar el detalle.",
      );
    }
  }
  return (
    <section className="rounded-lg border bg-card">
      <div className="flex flex-col gap-3 border-b p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <h2 className="min-w-0 break-words font-semibold">
          <T text={section.title} /> ({rows.length})
        </h2>
        <label className="flex w-full flex-col gap-1 text-sm sm:w-auto sm:flex-row sm:items-center sm:gap-2">
          <T text="Buscar" />
          <input
            aria-label={`Buscar en ${section.title}`}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className="min-w-0 rounded-md border bg-background px-3 py-2 sm:ml-2"
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="p-3 text-destructive">
          {error}
        </p>
      )}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-max text-left text-sm">
          <thead>
            <tr>
              {section.columns.map(([key, label]) => (
                <th key={key} className="px-4 py-3">
                  <T text={label} />
                </th>
              ))}
              <th className="px-4 py-3">
                <T text="Detalle" />
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.slice((page - 1) * 20, page * 20).map((row, index) => (
              <tr key={String(row.id ?? index)} className="border-t">
                {section.columns.map(([key]) => (
                  <td key={key} className="px-4 py-3">
                    {text(valueAt(row, key))}
                  </td>
                ))}
                <td className="px-4 py-3">
                  <Button variant="outline" onClick={() => void detail(row)}>
                    <T text="Ver detalle" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <p className="p-8 text-center text-muted-foreground">
            <T text="No hay registros con estos filtros." />
          </p>
        )}
      </div>
      <div className="space-y-2 p-3 md:hidden">
        {rows.slice((page - 1) * 20, page * 20).map((row, index) => (
          <article
            key={String(row.id ?? index)}
            className="space-y-3 rounded-md border p-3"
          >
            <dl className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
              {section.columns.map(([key, label]) => (
                <div key={key} className="min-w-0">
                  <dt className="text-xs font-medium text-muted-foreground">
                    <T text={label} />
                  </dt>
                  <dd className="break-words text-sm">{text(valueAt(row, key))}</dd>
                </div>
              ))}
            </dl>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => void detail(row)}
            >
              <T text="Ver detalle" />
            </Button>
          </article>
        ))}
        {!rows.length && (
          <p className="p-5 text-center text-sm text-muted-foreground">
            <T text="No hay registros con estos filtros." />
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2 border-t p-3 sm:justify-end sm:gap-3">
        <Button
          variant="outline"
          disabled={page <= 1}
          onClick={() => setPage(page - 1)}
        >
          <T text="Anterior" />
        </Button>
        <span className="px-1 text-sm tabular-nums">
          {page} / {Math.max(1, Math.ceil(rows.length / 20))}
        </span>
        <Button
          variant="outline"
          disabled={page * 20 >= rows.length}
          onClick={() => setPage(page + 1)}
        >
          <T text="Siguiente" />
        </Button>
      </div>
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogPopup className="max-h-[85vh] w-[calc(100vw-2rem)] max-w-3xl overflow-y-auto">
          <DialogTitle>
            <T text="Detalle de consulta" />
          </DialogTitle>
          <DialogDescription>
            <T text="Socio · Solo lectura" />
          </DialogDescription>
          <ReadDetails value={selected} />
        </DialogPopup>
      </Dialog>
    </section>
  );
}

const fieldLabels: Record<string, string> = {
  title: "Título",
  description: "Descripción",
  name: "Nombre",
  tag: "Caravana",
  status: "Estado",
  category: "Categoría",
  priority: "Prioridad",
  firstName: "Nombre",
  secondName: "Segundo nombre",
  lastName: "Apellido",
  email: "Correo",
  role: "Rol",
  gender: "Sexo",
  breed: "Raza",
  color: "Color",
  birthDate: "Nacimiento",
  date: "Fecha",
  expirationDate: "Vencimiento",
  registerDate: "Fecha de registro",
  updateDate: "Última actualización",
  observation: "Observaciones",
  observations: "Observaciones",
  weight: "Peso (kg)",
  doseAmount: "Dosis aplicada",
  dose: "Dosis",
  administrationRoute: "Vía",
  lot: "Lote",
  obligatory: "Obligatoria",
  details: "Mediciones",
  Animal: "Animal",
  Corral: "Corral",
  Mother: "Madre",
  Father: "Padre",
  Vaccine: "Vacuna",
  Vaccination: "Vacunación",
  VaccinationDetail: "Vacunas aplicadas",
  Weighting: "Pesaje",
  Breeding: "Servicio reproductivo",
  Calving: "Parto",
  PregnancyCheck: "Control de preñez",
  PregnancyLoss: "Pérdida de preñez",
  User_Activity_responsibleIdToUser: "Responsable",
  User_Activity_userIdToUser: "Registrado por",
  UploadedBy: "Registrado por",
  content: "Contenido",
  messages: "Mensajes",
  amount: "Importe",
  currency: "Moneda",
  type: "Tipo",
  method: "Método",
  diagnosis: "Diagnóstico",
  cause: "Causa",
  probableCause: "Causa probable",
  capacity: "Capacidad",
  size: "Superficie",
};
function ReadDetails({ value }: { value: unknown }) {
  if (value === null || typeof value !== "object")
    return <span className="whitespace-pre-wrap">{text(value)}</span>;
  if (Array.isArray(value))
    return (
      <ul className="space-y-2">
        {value.map((item, index) => (
          <li key={index} className="rounded-md border p-3">
            <ReadDetails value={item} />
          </li>
        ))}
      </ul>
    );
  return (
    <dl className="mt-3 space-y-3">
      {Object.entries(value)
        .filter(([key]) => !/password|secret|token|Id$|^id$/i.test(key))
        .map(([key, item]) => (
          <div key={key}>
            <dt className="text-sm font-medium">
              <T
                text={
                  fieldLabels[key] ?? key.replace(/([a-z])([A-Z])/g, "$1 $2")
                }
              />
            </dt>
            <dd className="break-words text-sm text-muted-foreground">
              <ReadDetails value={item} />
            </dd>
          </div>
        ))}
    </dl>
  );
}

export function PartnerDocuments() {
  const { token } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    apiFetch<Row[]>("/reports", { token })
      .then((items) => {
        if (!cancelled) setRows(items);
      })
      .catch((err) => {
        if (!cancelled)
          setError(
            err instanceof ApiError
              ? err.message
              : "No se pudieron consultar los documentos.",
          );
      });
    return () => {
      cancelled = true;
    };
  }, [token]);
  async function download(row: Row) {
    if (!token) return;
    try {
      setError("");
      await downloadFile(
        `/reports/${encodeURIComponent(String(row.id))}/download`,
        token,
        String(row.fileName),
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo descargar el documento.",
      );
    }
  }
  return (
    <div className="space-y-3 p-3 sm:p-4">
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {rows.length === 0 && (
        <p className="text-sm text-muted-foreground">
          <T text="No hay documentos registrados." />
        </p>
      )}
      {rows.map((row) => (
        <article
          key={String(row.id)}
          className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:p-4"
        >
          <div>
            <h3 className="break-words font-medium">{text(row.title)}</h3>
            <p className="text-sm text-muted-foreground">
              {text(row.description)}
            </p>
          </div>
          <Button
            variant="outline"
            className="w-full shrink-0 sm:w-auto"
            onClick={() => void download(row)}
          >
            <Download />
            <T text="Descargar" />
          </Button>
        </article>
      ))}
    </div>
  );
}
