import { apiFetch } from "@/lib/api/client";

export type NoveltyType = "PATRULLAJE" | "INTRUSION" | "INCIDENTE" | "MANTENIMIENTO" | "OTRO";

export interface Novelty {
    id: string;
    title: string;
    description: string | null;
    type: NoveltyType;
    location: string | null;
    registerDate: string;
    updateDate: string;
    userId: string;
    ownerId: string;
    User: {
        id: string;
        firstName: string;
        lastName: string;
    };
}

export interface ListNoveltyResponse {
    items: Novelty[];
    total: number;
    page: number;
    limit: number;
}

export interface CreateNoveltyRequest {
    title: string;
    description?: string;
    type: NoveltyType;
    location?: string;
}

export interface UpdateNoveltyRequest {
    title?: string;
    description?: string;
    type?: NoveltyType;
    location?: string;
}

export async function listNovelties(
    token: string,
    filters?: {
        type?: NoveltyType;
        from?: string;
        to?: string;
        page?: number;
        limit?: number;
    }
) {
    const params = new URLSearchParams();
    if (filters?.type) params.append("type", filters.type);
    if (filters?.from) params.append("from", filters.from);
    if (filters?.to) params.append("to", filters.to);
    if (filters?.page) params.append("page", String(filters.page));
    if (filters?.limit) params.append("limit", String(filters.limit));

    const query = params.toString();
    return apiFetch<ListNoveltyResponse>(`/novedades${query ? `?${query}` : ""}`, {
        token,
    });
}

export async function getNovelty(token: string, id: string) {
    return apiFetch<Novelty>(`/novedades/${id}`, { token });
}

export async function createNovelty(token: string, data: CreateNoveltyRequest) {
    return apiFetch<Novelty>("/novedades", {
        token,
        method: "POST",
        body: data,
    });
}

export async function updateNovelty(
    token: string,
    id: string,
    data: UpdateNoveltyRequest
) {
    return apiFetch<Novelty>(`/novedades/${id}`, {
        token,
        method: "PATCH",
        body: data,
    });
}

export async function deleteNovelty(token: string, id: string) {
    return apiFetch<void>(`/novedades/${id}`, {
        token,
        method: "DELETE",
    });
}
