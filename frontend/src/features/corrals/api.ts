import { apiFetch } from "@/lib/api/client";
import type { AnimalListResponse } from "@/features/herd/types";
import type { Corral, CorralListResponse, CreateCorralPayload, UpdateCorralPayload } from "./types";

export type MassMoveAnimalsPayload = {
    corralOrigen: string;
    corralDestino: string;
    sexo?: "MALE" | "FEMALE";
    categoria?:
    | "TORO"
    | "VACA"
    | "NOVILLO"
    | "VAQUILLONA"
    | "TERNERO"
    | "TERNERA";
    edadMinima?: number;
    edadMaxima?: number;
    preview?: boolean;
};

export interface MassMoveAnimalsResponse {
    moved: number;
    matched: number;
    preview: boolean;
    corralOrigen: Corral;
    corralDestino: Corral;
}

export function listUnassignedAnimalsRequest(token: string, page = 1, limit = 100) {
    return apiFetch<AnimalListResponse>(`/corrales/animales-sin-asignar?page=${page}&limit=${limit}`, { token });
}

export function assignAnimalsRequest(token: string, corralId: string, animalIds: string[]) {
    return apiFetch<{ assigned: number; corral: Corral }>("/corrales/asignar-animales", {
        method: "POST",
        body: { corralId, animalIds },
        token,
    });
}

export function listCorralsRequest(token: string) {
    return apiFetch<CorralListResponse>("/corrales", { token });
}

export function createCorralRequest(
    token: string,
    payload: CreateCorralPayload,
) {
    return apiFetch<Corral>("/corrales", {
        method: "POST",
        body: payload,
        token,
    });
}

export function updateCorralRequest(
    token: string,
    id: string,
    payload: UpdateCorralPayload,
) {
    return apiFetch<Corral>(`/corrales/${id}`, {
        method: "PATCH",
        body: payload,
        token,
    });
}

export function moveAnimalsMassRequest(
    token: string,
    payload: MassMoveAnimalsPayload,
) {
    return apiFetch<MassMoveAnimalsResponse>("/corrales/movimiento-masivo", {
        method: "POST",
        body: payload,
        token,
    });
}
