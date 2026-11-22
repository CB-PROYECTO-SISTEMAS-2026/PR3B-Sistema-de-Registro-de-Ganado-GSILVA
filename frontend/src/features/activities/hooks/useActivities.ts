import { useQuery } from "@powersync/react";
import { useMemo } from "react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import type { ActivityRecord } from "@/lib/powersync/schema";
import type { Activity, ActivityCategory, ActivityPriority, ActivityStatus } from "../api";

export function useActivities(filters: {
  priority: string;
  category: string;
  mine: string;
}): { activities: Activity[]; isLoading: boolean } {
  const { user } = useAuth();
  const { data, isFetching } = useQuery<ActivityRecord>(
    "SELECT * FROM Activity ORDER BY status ASC, expirationDate ASC",
  );

  const activities = useMemo(() => {
    return data
      .filter((row): row is ActivityRecord & { userId: string } => row.userId !== null)
      .filter((row) => {
        // Staff: creadas por ellos o asignadas a ellos.
        // Owner: todas las sincronizadas de la granja (PowerSync ya filtra), salvo "mine".
        if (user?.role !== "OWNER") {
          if (row.responsibleId !== user?.id && row.userId !== user?.id) {
            return false;
          }
        }
        if (filters.priority && row.priority !== filters.priority) return false;
        if (filters.category && row.category !== filters.category) return false;
        if (filters.mine === "true" && row.responsibleId !== user?.id) return false;
        return true;
      })
      .map(
        (row): Activity => ({
          id: row.id,
          title: row.title ?? "",
          description: row.description,
          priority: (row.priority as ActivityPriority) || "MEDIUM",
          category: (row.category as ActivityCategory) || "VACCINATION",
          status: (row.status as ActivityStatus) || "PENDING",
          expirationDate: row.expirationDate,
          registerDate: row.registerDate ?? undefined,
          userId: row.userId,
          responsibleId: row.responsibleId,
          User_Activity_responsibleIdToUser:
            row.responsibleId && user && row.responsibleId === user.id
              ? { firstName: user.firstName, lastName: user.lastName }
              : null,
        }),
      );
  }, [data, filters.category, filters.mine, filters.priority, user]);

  return {
    activities,
    isLoading: isFetching && data.length === 0,
  };
}
