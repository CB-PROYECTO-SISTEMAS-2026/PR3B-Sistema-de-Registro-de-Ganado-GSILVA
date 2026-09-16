import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { listCorralsRequest } from "../api";
import type { CorralListResponse } from "../types";

interface UseCorralsResult {
    list: CorralListResponse | null;
    isLoading: boolean;
    error: string | null;
    refresh: () => void;
}

export function useCorrals(): UseCorralsResult {
    const { token } = useAuth();
    const [list, setList] = useState<CorralListResponse | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [refreshKey, setRefreshKey] = useState(0);

    useEffect(() => {
        if (!token) return;

        setIsLoading(true);
        setError(null);

        listCorralsRequest(token)
            .then(setList)
            .catch(() => setError("No se pudo cargar el listado de corrales"))
            .finally(() => setIsLoading(false));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [token, refreshKey]);

    const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);

    return { list, isLoading, error, refresh };
}
