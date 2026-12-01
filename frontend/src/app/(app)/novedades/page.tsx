"use client";
import { T, useT } from "@/i18n/LanguageProvider";

import { useContext, useEffect, useEffectEvent, useMemo, useState } from "react";
import { PowerSyncContext } from "@powersync/react";
import { useSearchParams } from "next/navigation";
import { hasPermission } from "@/features/auth/permissions";
import { farmIdOf } from "@/features/auth/farm";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Plus } from "lucide-react";
import { ApiError } from "@/lib/api/client";
import {
  listNovelties,
  createNovelty,
  updateNovelty,
  deleteNovelty,
  getNovelty,
  Novelty,
  NoveltyType,
  CreateNoveltyRequest,
  UpdateNoveltyRequest,
} from "@/features/novelties/api";
import {
  deleteNoveltyLocal,
  insertNovelty,
  updateNoveltyLocal,
} from "@/features/novelties/db";
import { useNovelties } from "@/features/novelties/hooks/useNovelties";
import { NoveltyTable } from "@/features/novelties/components/NoveltyTable";
import { NoveltyDialog } from "@/features/novelties/components/NoveltyDialog";
import { NoveltyFilters } from "@/features/novelties/components/NoveltyFilters";
import {
  CLIENT_LIST_PAGE_SIZE,
  SimplePagination,
  paginateItems,
} from "@/components/list/ClientListControls";

export default function NovedadesPage() {
  const translate = useT();
  const searchParams = useSearchParams();
  const requestedNoveltyId = searchParams.get("id");
  const { user, token } = useAuth();
  const db = useContext(PowerSyncContext);
  const [remoteNovelties, setRemoteNovelties] = useState<Novelty[]>([]);
  const [loadingRemote, setLoadingRemote] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingNovelty, setEditingNovelty] = useState<Novelty | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [highlightedNoveltyId, setHighlightedNoveltyId] = useState<string | null>(null);

  const [filterType, setFilterType] = useState<NoveltyType | undefined>();
  const [filterFrom, setFilterFrom] = useState<string | undefined>();
  const [filterTo, setFilterTo] = useState<string | undefined>();
  const [filterSearch, setFilterSearch] = useState("");
  const [page, setPage] = useState(1);

  const canCreate = hasPermission(user, "novedades:write");
  const canEdit = hasPermission(user, "novedades:write");
  const canDelete = hasPermission(user, "novedades:delete");

  const local = useNovelties({
    type: filterType,
    from: filterFrom,
    to: filterTo,
    search: filterSearch,
  });
  const useLocal = Boolean(db);
  const filteredRemote = useMemo(() => {
    const query = filterSearch.trim().toLowerCase();
    return remoteNovelties.filter((item) => {
      if (filterType && item.type !== filterType) return false;
      const day = item.registerDate.slice(0, 10);
      if (filterFrom && day < filterFrom) return false;
      if (filterTo && day > filterTo) return false;
      if (query) {
        const haystack = [
          item.title,
          item.description ?? "",
          item.location ?? "",
          item.type,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [remoteNovelties, filterType, filterFrom, filterTo, filterSearch]);
  // Merge REST + SQLite: si PowerSync no baja Novelty (publication vieja),
  // el listado remoto evita que la UI quede vacía tras el checkpoint.
  const novelties = useMemo(() => {
    if (!useLocal) return filteredRemote;
    const byId = new Map<string, Novelty>();
    for (const item of filteredRemote) byId.set(item.id, item);
    for (const item of local.items) byId.set(item.id, item);
    return Array.from(byId.values()).sort((a, b) =>
      (b.registerDate ?? "").localeCompare(a.registerDate ?? ""),
    );
  }, [useLocal, filteredRemote, local.items]);
  const loading = useLocal
    ? local.isLoading && loadingRemote && remoteNovelties.length === 0
    : loadingRemote;
  const { pageItems, safePage } = paginateItems(
    novelties,
    page,
    CLIENT_LIST_PAGE_SIZE,
  );

  useEffect(() => {
    setPage(1);
  }, [filterType, filterFrom, filterTo, filterSearch]);

  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  const loadNovelties = async () => {
    if (!token) return;
    setLoadingRemote(true);
    setError(null);
    try {
      const response = await listNovelties(token, {
        type: filterType,
        from: filterFrom,
        to: filterTo,
      });
      setRemoteNovelties(response.items);
    } catch (err) {
      const apiError = err as ApiError;
      // Con base local seguimos mostrando SQLite aunque falle el REST.
      if (!useLocal) {
        setError(apiError?.message || "Error al cargar las novedades");
      }
    } finally {
      setLoadingRemote(false);
    }
  };
  const loadNoveltiesEffect = useEffectEvent(() => loadNovelties());

  useEffect(() => {
    if (useLocal && local.error) setError(local.error);
    loadNoveltiesEffect();
  }, [token, filterType, filterFrom, filterTo, useLocal, local.error]);

  useEffect(() => {
    if (!requestedNoveltyId) return;
    if (novelties.some((novelty) => novelty.id === requestedNoveltyId)) {
      setHighlightedNoveltyId(requestedNoveltyId);
      return;
    }

    if (!token) return;

    let cancelled = false;
    void getNovelty(token, requestedNoveltyId)
      .then((novelty) => {
        if (cancelled) return;
        setRemoteNovelties((current) =>
          current.some((item) => item.id === novelty.id)
            ? current
            : [novelty, ...current],
        );
        setHighlightedNoveltyId(novelty.id);
      })
      .catch(() => {
        if (!cancelled) setHighlightedNoveltyId(null);
      });

    return () => {
      cancelled = true;
    };
  }, [token, requestedNoveltyId, novelties]);

  useEffect(() => {
    if (!highlightedNoveltyId) return;
    const index = novelties.findIndex((item) => item.id === highlightedNoveltyId);
    if (index >= 0) {
      const targetPage = Math.floor(index / CLIENT_LIST_PAGE_SIZE) + 1;
      if (targetPage !== page) {
        setPage(targetPage);
        return;
      }
    }
    const rows = Array.from(
      document.querySelectorAll<HTMLElement>(
        `[data-novelty-id="${highlightedNoveltyId}"]`,
      ),
    );
    const row =
      rows.find((el) => el.offsetParent !== null) ?? rows[0] ?? null;
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ behavior: "smooth", block: "center" });
    const timeout = window.setTimeout(() => setHighlightedNoveltyId(null), 3000);
    return () => window.clearTimeout(timeout);
  }, [highlightedNoveltyId, novelties, page, pageItems]);

  const handleCreate = async (data: CreateNoveltyRequest) => {
    if (!user) return;
    setSubmitting(true);
    try {
      if (db) {
        const now = new Date().toISOString();
        const id = crypto.randomUUID();
        await insertNovelty(db, {
          id,
          title: data.title,
          description: data.description ?? null,
          type: data.type,
          location: data.location ?? null,
          registerDate: now,
          updateDate: now,
          userId: user.id,
          ownerId: farmIdOf(user),
        });
        // Optimistic en remoto: si el checkpoint de PowerSync borra la fila
        // local antes de replicar, el merge con REST/local sigue mostrando.
        setRemoteNovelties((current) => [
          {
            id,
            title: data.title,
            description: data.description ?? null,
            type: data.type,
            location: data.location ?? null,
            registerDate: now,
            updateDate: now,
            userId: user.id,
            ownerId: farmIdOf(user),
            User: {
              id: user.id,
              firstName: user.firstName,
              lastName: user.lastName,
            },
          },
          ...current.filter((item) => item.id !== id),
        ]);
        if (token) void loadNovelties();
      } else if (token) {
        await createNovelty(token, data);
        await loadNovelties();
      } else {
        alert(
          translate(
            "Sin conexión y sin base local. Reintenta cuando vuelva la señal.",
          ),
        );
      }
    } catch (err) {
      const apiError = err as ApiError;
      alert(translate(apiError?.message || "Error al crear la novedad"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdate = async (data: UpdateNoveltyRequest) => {
    if (!editingNovelty) return;
    setSubmitting(true);
    try {
      if (db) {
        await updateNoveltyLocal(db, editingNovelty.id, {
          title: data.title ?? editingNovelty.title,
          description:
            data.description !== undefined
              ? data.description
              : editingNovelty.description,
          type: data.type ?? editingNovelty.type,
          location:
            data.location !== undefined ? data.location : editingNovelty.location,
        });
        setEditingNovelty(undefined);
      } else if (token) {
        await updateNovelty(token, editingNovelty.id, data);
        setEditingNovelty(undefined);
        await loadNovelties();
      } else {
        alert(
          translate(
            "Sin conexión y sin base local. Reintenta cuando vuelva la señal.",
          ),
        );
      }
    } catch (err) {
      const apiError = err as ApiError;
      alert(translate(apiError?.message || "Error al actualizar la novedad"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDialogSubmit = async (
    data: CreateNoveltyRequest | UpdateNoveltyRequest,
  ) => {
    if (editingNovelty) {
      await handleUpdate(data as UpdateNoveltyRequest);
      return;
    }
    await handleCreate(data as CreateNoveltyRequest);
  };

  const handleDelete = async (id: string) => {
    try {
      if (db) {
        await deleteNoveltyLocal(db, id);
      } else if (token) {
        await deleteNovelty(token, id);
        await loadNovelties();
      } else {
        alert(
          translate(
            "Sin conexión y sin base local. Reintenta cuando vuelva la señal.",
          ),
        );
      }
    } catch (err) {
      const apiError = err as ApiError;
      alert(translate(apiError?.message || "Error al eliminar la novedad"));
    }
  };

  const handleEdit = (novelty: Novelty) => {
    setEditingNovelty(novelty);
    setDialogOpen(true);
  };

  const handleResetFilters = () => {
    setFilterType(undefined);
    setFilterFrom(undefined);
    setFilterTo(undefined);
    setFilterSearch("");
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:space-y-6 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-4">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground sm:text-sm">
            <T text="Seguridad y mantenimiento" />
          </p>
          <h1 className="text-lg font-semibold tracking-tight sm:text-xl md:text-2xl">
            <T text="Novedades de la Granja" />
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            <T text="Registra y consulta el historial de patrullajes e incidentes" />
          </p>
        </div>
        {canCreate && (
          <Button
            size="sm"
            className="h-8 w-full text-xs sm:text-sm md:w-auto"
            onClick={() => {
              setEditingNovelty(undefined);
              setDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            <T text="Nueva Novedad" />
          </Button>
        )}
      </div>

      {error && (
        <Card className="border-destructive/40 bg-destructive/10 p-4">
          <p className="text-sm text-destructive">{translate(error)}</p>
        </Card>
      )}

      <NoveltyFilters
        type={filterType}
        onTypeChange={setFilterType}
        from={filterFrom}
        onFromChange={setFilterFrom}
        to={filterTo}
        onToChange={setFilterTo}
        search={filterSearch}
        onSearchChange={setFilterSearch}
        onReset={handleResetFilters}
      />

      <Card className="overflow-hidden border-border bg-card p-0">
        <NoveltyTable
          novelties={pageItems}
          currentUserId={user?.id}
          canEdit={canEdit}
          canEditAll={user?.role === "OWNER"}
          canDelete={canDelete}
          highlightedNoveltyId={highlightedNoveltyId}
          onEdit={handleEdit}
          onDelete={handleDelete}
          isLoading={loading}
        />
        <SimplePagination
          page={safePage}
          total={novelties.length}
          onPageChange={setPage}
        />
      </Card>

      <NoveltyDialog
        open={dialogOpen}
        novelty={editingNovelty}
        onOpenChange={setDialogOpen}
        onSubmit={handleDialogSubmit}
        isLoading={submitting}
      />
    </div>
  );
}
