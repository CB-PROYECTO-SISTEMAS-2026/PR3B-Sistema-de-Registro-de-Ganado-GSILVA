import { useQuery } from "@powersync/react";
import { useMemo } from "react";
import { farmIdOf } from "@/features/auth/farm";
import { useAuth } from "@/features/auth/hooks/useAuth";
import type { NoveltyRecord, UserRecord } from "@/lib/powersync/schema";
import type { Novelty, NoveltyType } from "../api";

interface UseNoveltiesOptions {
  type?: NoveltyType;
  from?: string;
  to?: string;
  search?: string;
}

interface UseNoveltiesResult {
  items: Novelty[];
  isLoading: boolean;
  error: string | null;
}

function toNovelty(
  row: NoveltyRecord,
  author: { id: string; firstName: string; lastName: string },
): Novelty {
  return {
    id: row.id,
    title: row.title ?? "",
    description: row.description,
    type: (row.type as NoveltyType) ?? "OTRO",
    location: row.location,
    registerDate: row.registerDate ?? "",
    updateDate: row.updateDate ?? "",
    userId: row.userId ?? "",
    ownerId: row.ownerId ?? "",
    User: author,
  };
}

export function useNovelties(
  options: UseNoveltiesOptions = {},
): UseNoveltiesResult {
  const { user } = useAuth();
  const query = useQuery<NoveltyRecord>(
    "SELECT * FROM Novelty ORDER BY registerDate DESC",
  );
  const usersQuery = useQuery<UserRecord>("SELECT id, firstName, lastName FROM User");

  const farmId = user ? farmIdOf(user) : undefined;

  const items = useMemo(() => {
    const authors = new Map(
      usersQuery.data.map((row) => [
        row.id,
        {
          id: row.id,
          firstName: row.firstName ?? "Usuario",
          lastName: row.lastName ?? "",
        },
      ]),
    );
    if (user) {
      authors.set(user.id, {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
      });
    }

    const search = options.search?.trim().toLowerCase() ?? "";

    return query.data
      .filter((row) => {
        if (farmId && row.ownerId && row.ownerId !== farmId) return false;
        if (options.type && row.type !== options.type) return false;
        const registerDay = (row.registerDate ?? "").slice(0, 10);
        if (options.from && registerDay && registerDay < options.from) return false;
        if (options.to && registerDay && registerDay > options.to) return false;
        if (search) {
          const haystack = [
            row.title ?? "",
            row.description ?? "",
            row.location ?? "",
            row.type ?? "",
          ]
            .join(" ")
            .toLowerCase();
          if (!haystack.includes(search)) return false;
        }
        return true;
      })
      .map((row) =>
        toNovelty(
          row,
          authors.get(row.userId ?? "") ?? {
            id: row.userId ?? "",
            firstName: "Usuario",
            lastName: "",
          },
        ),
      );
  }, [
    query.data,
    usersQuery.data,
    farmId,
    options.type,
    options.from,
    options.to,
    options.search,
    user,
  ]);

  return {
    items,
    isLoading: query.isFetching && query.data.length === 0,
    error: query.error ? "Error al cargar las novedades" : null,
  };
}
