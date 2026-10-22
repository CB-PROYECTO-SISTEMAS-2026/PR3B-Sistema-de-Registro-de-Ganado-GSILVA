export interface Corral {
    id: string;
    nombre: string;
    hectareas: number | null;
    capacidadMaxima: number;
    createdAt: string;
    updatedAt: string;
    animalesActuales: number;
    capacidadDisponible: number;
    ocupacionPorcentaje: number;
}

export interface CorralListResponse {
    items: Corral[];
    total: number;
}

export interface CreateCorralPayload {
    nombre: string;
    hectareas?: number;
    capacidadMaxima: number;
}

export type UpdateCorralPayload = Partial<CreateCorralPayload>;
