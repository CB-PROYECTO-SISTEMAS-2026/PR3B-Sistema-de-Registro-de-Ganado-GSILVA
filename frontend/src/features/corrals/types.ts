export type CorralStatus = "ACTIVE" | "INACTIVE";

export interface Corral {
    id: string;
    name: string;
    size: number;
    capacity: number;
    status: CorralStatus;
    registerDate: string;
    lastUpdate: string;
    userId?: string;
    animalesActuales: number;
    males: number;
    females: number;
    capacidadDisponible: number;
    ocupacionPorcentaje: number;
}

export interface CorralListResponse {
    items: Corral[];
    total: number;
}

export interface CreateCorralPayload {
    id?: string;
    name: string;
    size: number;
    capacity: number;
}

export interface CreateTransferPayload {
    id?: string;
    corralToId: string | null;
    date?: string;
    observation?: string;
    details: Array<{ id?: string; animalId: string }>;
}

export interface UpdateCorralPayload {
    name?: string;
    size?: number;
    capacity?: number;
    status?: CorralStatus;
}
