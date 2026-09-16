import { apiFetch } from "@/lib/api/client";
import type { Corral, CorralListResponse, CreateCorralPayload } from "./types";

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
