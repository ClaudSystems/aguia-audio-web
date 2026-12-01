// types/track.ts
export interface Track {
    id: string;
    filename: string;
    size: number;
    created: string;
    path: string;
    duration?: number;  // Duração em segundos (opcional)
}