import { useQuery } from "@powersync/react";
import { useMemo } from "react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import type {
  ActivityRecord,
  BreedingRecord,
  UserRecord,
  VaccinationRecord,
  VaccineRecord,
  WeightingRecord,
} from "@/lib/powersync/schema";
import type {
  Activity,
  ActivityCategory,
  ActivityPriority,
  ActivityStatus,
} from "../api";

type AnimalLite = {
  id: string;
  tag: string;
  name: string | null;
  breed: string | null;
  gender: string | null;
  calvingId: string | null;
};

type VaccinationDetailRow = {
  id: string;
  vaccinationId: string;
  vaccineId: string;
  doseAmount: number | null;
};

type WeightingDetailRow = {
  id: string;
  weightingId: string;
  animalId: string;
  weight: number;
  date: string | null;
  observation: string | null;
};

type CalvingRow = {
  id: string;
  date: string | null;
  observation: string | null;
  breedingId: string | null;
};

type PregnancyCheckRow = {
  id: string;
  date: string | null;
  method: string | null;
  diagnosis: string | null;
  observation: string | null;
  breedingId: string | null;
};

type PregnancyLossRow = {
  id: string;
  activityId: string | null;
  date: string | null;
  type: string | null;
  probableCause: string | null;
  observation: string | null;
  breedingId: string | null;
};

function animalRef(animal: AnimalLite | undefined) {
  if (!animal) return null;
  return { id: animal.id, tag: animal.tag, name: animal.name };
}

export function useActivities(filters: {
  priority: string;
  category: string;
  mine: string;
}): { activities: Activity[]; isLoading: boolean } {
  const { user } = useAuth();
  const activitiesQuery = useQuery<ActivityRecord>(
    "SELECT * FROM Activity ORDER BY status ASC, expirationDate ASC",
  );
  const vaccinationsQuery = useQuery<VaccinationRecord>("SELECT * FROM Vaccination");
  const vaccinationDetailsQuery = useQuery<VaccinationDetailRow>(
    "SELECT * FROM VaccinationDetail",
  );
  const vaccinesQuery = useQuery<VaccineRecord>("SELECT * FROM Vaccine");
  const weightingsQuery = useQuery<WeightingRecord>("SELECT * FROM Weighting");
  const weightingDetailsQuery = useQuery<WeightingDetailRow>(
    "SELECT * FROM WeightingDetail",
  );
  const breedingsQuery = useQuery<BreedingRecord>("SELECT * FROM Breeding");
  const calvingsQuery = useQuery<CalvingRow>("SELECT * FROM Calving");
  const checksQuery = useQuery<PregnancyCheckRow>("SELECT * FROM PregnancyCheck");
  const lossesQuery = useQuery<PregnancyLossRow>("SELECT * FROM PregnancyLoss");
  const animalsQuery = useQuery<AnimalLite>(
    "SELECT id, tag, name, breed, gender, calvingId FROM Animal",
  );
  const usersQuery = useQuery<Pick<UserRecord, "id" | "firstName" | "lastName">>(
    "SELECT id, firstName, lastName FROM User",
  );

  const activities = useMemo(() => {
    const animals = new Map(animalsQuery.data.map((row) => [row.id, row]));
    const users = new Map(usersQuery.data.map((row) => [row.id, row]));
    const vaccines = new Map(vaccinesQuery.data.map((row) => [row.id, row]));
    const vaccinations = new Map(
      vaccinationsQuery.data.map((row) => [row.id, row]),
    );
    const weightings = new Map(weightingsQuery.data.map((row) => [row.id, row]));
    const breedings = new Map(breedingsQuery.data.map((row) => [row.id, row]));
    const calvings = new Map(calvingsQuery.data.map((row) => [row.id, row]));
    const checks = new Map(checksQuery.data.map((row) => [row.id, row]));
    const lossesByActivity = new Map(
      lossesQuery.data
        .filter((row) => row.activityId)
        .map((row) => [row.activityId as string, row]),
    );

    const detailsByVaccination = new Map<string, VaccinationDetailRow[]>();
    for (const detail of vaccinationDetailsQuery.data) {
      const list = detailsByVaccination.get(detail.vaccinationId) ?? [];
      list.push(detail);
      detailsByVaccination.set(detail.vaccinationId, list);
    }

    const detailsByWeighting = new Map<string, WeightingDetailRow[]>();
    for (const detail of weightingDetailsQuery.data) {
      const list = detailsByWeighting.get(detail.weightingId) ?? [];
      list.push(detail);
      detailsByWeighting.set(detail.weightingId, list);
    }

    if (user) {
      users.set(user.id, {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
      });
    }

    return activitiesQuery.data
      .filter((row) => {
        if (user?.role !== "OWNER") {
          if (row.responsibleId !== user?.id && row.userId !== user?.id) {
            return false;
          }
        }
        if (filters.priority && row.priority !== filters.priority) return false;
        if (filters.mine === "true" && row.responsibleId !== user?.id) return false;
        if (filters.category) {
          const isLoss =
            lossesByActivity.has(row.id) ||
            row.category === "PREGNANCY_LOSS";
          if (filters.category === "PREGNANCY_LOSS") {
            if (!isLoss) return false;
          } else if (filters.category === "PREGNANCY_CHECK") {
            if (isLoss || row.category !== "PREGNANCY_CHECK") return false;
          } else if (row.category !== filters.category) {
            return false;
          }
        }
        return true;
      })
      .map((row): Activity => {
        const vaccination = vaccinations.get(row.id);
        const weighting = weightings.get(row.id);
        const breeding = breedings.get(row.id);
        const calving = calvings.get(row.id);
        const check = checks.get(row.id);
        const loss = lossesByActivity.get(row.id);
        const responsible = row.responsibleId
          ? users.get(row.responsibleId)
          : undefined;
        const linkedAnimal = row.animalId ? animals.get(row.animalId) : undefined;

        const motherFromBreeding = breeding?.motherId
          ? animals.get(breeding.motherId)
          : undefined;
        const fatherFromBreeding = breeding?.fatherId
          ? animals.get(breeding.fatherId)
          : undefined;

        const calvingBreeding = calving?.breedingId
          ? breedings.get(calving.breedingId)
          : undefined;
        const checkBreeding = check?.breedingId
          ? breedings.get(check.breedingId)
          : undefined;
        const lossBreeding = loss?.breedingId
          ? breedings.get(loss.breedingId)
          : undefined;

        const hasClinical = Boolean(
          vaccination || weighting || breeding || calving || check || loss,
        );
        const rawStatus = (row.status as ActivityStatus) || "PENDING";
        // Si ya hay registro clínico, la actividad está hecha aunque el status
        // remoto/caché siga en PENDING.
        const status: ActivityStatus =
          hasClinical && rawStatus === "PENDING" ? "COMPLETED" : rawStatus;

        return {
          id: row.id,
          title: row.title ?? "",
          description: row.description,
          priority: (row.priority as ActivityPriority) || "MEDIUM",
          category: loss
            ? "PREGNANCY_LOSS"
            : (row.category as ActivityCategory) || "VACCINATION",
          status,
          expirationDate: row.expirationDate,
          registerDate: row.registerDate ?? undefined,
          userId: row.userId ?? "",
          responsibleId: row.responsibleId,
          User_Activity_responsibleIdToUser: responsible
            ? {
                firstName: responsible.firstName ?? "",
                lastName: responsible.lastName ?? "",
              }
            : null,
          Animal: animalRef(linkedAnimal) ?? undefined,
          Vaccination: vaccination
            ? {
                date: vaccination.date ?? "",
                observation: vaccination.observation,
                Animal:
                  animalRef(
                    vaccination.animalId
                      ? animals.get(vaccination.animalId)
                      : undefined,
                  ) ?? { id: vaccination.animalId ?? "", tag: "—", name: null },
                VaccinationDetail: (detailsByVaccination.get(row.id) ?? []).map(
                  (detail) => {
                    const vaccine = vaccines.get(detail.vaccineId);
                    return {
                      doseAmount: detail.doseAmount,
                      Vaccine: {
                        id: detail.vaccineId,
                        name: vaccine?.name ?? "Vacuna",
                        dose: vaccine?.dose ?? null,
                      },
                    };
                  },
                ),
              }
            : null,
          Weighting: weighting
            ? {
                date: weighting.date ?? "",
                observation: weighting.observation,
                details: (detailsByWeighting.get(row.id) ?? []).map((detail) => ({
                  weight: detail.weight,
                  date: detail.date,
                  observation: detail.observation,
                  Animal:
                    animalRef(animals.get(detail.animalId)) ?? {
                      id: detail.animalId,
                      tag: "—",
                      name: null,
                    },
                })),
              }
            : null,
          Breeding: breeding
            ? {
                type:
                  breeding.type === "NATURAL_MATING"
                    ? "NATURAL_MATING"
                    : "ARTIFICIAL_INSEMINATION",
                date: breeding.date ?? "",
                dueDate: breeding.dueDate,
                Father: fatherFromBreeding
                  ? {
                      id: fatherFromBreeding.id,
                      tag: fatherFromBreeding.tag,
                      name: fatherFromBreeding.name,
                      breed: fatherFromBreeding.breed,
                    }
                  : null,
                Mother: motherFromBreeding
                  ? {
                      id: motherFromBreeding.id,
                      tag: motherFromBreeding.tag,
                      name: motherFromBreeding.name,
                      breed: motherFromBreeding.breed,
                    }
                  : {
                      id: breeding.motherId ?? "",
                      tag: "—",
                      name: null,
                      breed: null,
                    },
              }
            : null,
          Calving: calving
            ? {
                id: calving.id,
                date: calving.date ?? undefined,
                observation: calving.observation,
                Breeding: {
                  Mother: animalRef(
                    calvingBreeding?.motherId
                      ? animals.get(calvingBreeding.motherId)
                      : undefined,
                  ),
                },
                Animals: animalsQuery.data
                  .filter((animal) => animal.calvingId === calving.id)
                  .map((animal) => ({
                    id: animal.id,
                    tag: animal.tag,
                    name: animal.name,
                    gender: animal.gender ?? "MALE",
                  })),
              }
            : null,
          PregnancyCheck: check
            ? {
                id: check.id,
                date: check.date ?? undefined,
                method:
                  check.method === "ULTRASOUND" ? "ULTRASOUND" : "RECTAL",
                diagnosis:
                  check.diagnosis === "NOT_PREGNANT"
                    ? "NOT_PREGNANT"
                    : "PREGNANT",
                observation: check.observation,
                Breeding: {
                  Mother: animalRef(
                    checkBreeding?.motherId
                      ? animals.get(checkBreeding.motherId)
                      : undefined,
                  ),
                },
              }
            : null,
          PregnancyLoss: loss
            ? {
                id: loss.id,
                date: loss.date ?? undefined,
                type:
                  loss.type === "EMBRYONIC_LOSS" ||
                  loss.type === "STILLBIRTH" ||
                  loss.type === "OTHER"
                    ? loss.type
                    : "ABORTION",
                probableCause: loss.probableCause,
                observation: loss.observation,
                Breeding: {
                  Mother: animalRef(
                    lossBreeding?.motherId
                      ? animals.get(lossBreeding.motherId)
                      : undefined,
                  ),
                },
              }
            : null,
        };
      });
  }, [
    activitiesQuery.data,
    animalsQuery.data,
    breedingsQuery.data,
    calvingsQuery.data,
    checksQuery.data,
    filters.category,
    filters.mine,
    filters.priority,
    lossesQuery.data,
    user,
    usersQuery.data,
    vaccinationDetailsQuery.data,
    vaccinationsQuery.data,
    vaccinesQuery.data,
    weightingDetailsQuery.data,
    weightingsQuery.data,
  ]);

  return {
    activities,
    isLoading:
      activitiesQuery.isFetching && activitiesQuery.data.length === 0,
  };
}
