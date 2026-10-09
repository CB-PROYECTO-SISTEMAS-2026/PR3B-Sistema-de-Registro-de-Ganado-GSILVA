import { apiFetch } from "@/lib/api/client";
import type {
    Corral,
    CorralListResponse,
    CreateCorralPayload,
    CreateTransferPayload,
    UpdateCorralPayload,
} from "./types";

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

export function createTransferRequest(token: string, payload: CreateTransferPayload) {
    return apiFetch<{ id: string }>("/transfers", {
        method: "POST",
        body: payload,
        token,
    });
}
