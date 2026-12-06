import type { Track } from '../types';

const API_URL = 'http://127.0.0.1:8000';

/**
 * Guarda uma faixa na pasta de Transferências do utilizador.
 * Modo browser: usa o URL local da faixa. Motor: pede o ficheiro ao motor e
 * guarda-o como blob (o atributo download é ignorado entre origens diferentes,
 * por isso o site em recorder.kwanga.cc não pode apontar direto para 127.0.0.1).
 */
export async function descarregarFaixa(track: Track): Promise<void> {
    const local = track.blobUrl
        ?? (window as unknown as { __aguiaUrlAudio?: (n: string) => string | undefined }).__aguiaUrlAudio?.(track.filename);
    let url = local;
    let temporario = false;
    if (!url) {
        const r = await fetch(`${API_URL}/api/audio/${encodeURIComponent(track.filename)}`);
        if (!r.ok) throw new Error(`o motor respondeu ${r.status}`);
        const blob = await r.blob();
        if (blob.size === 0) throw new Error('o ficheiro está vazio');
        url = URL.createObjectURL(blob);
        temporario = true;
    }
    const a = document.createElement('a');
    a.href = url;
    a.download = track.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (temporario) setTimeout(() => URL.revokeObjectURL(url!), 60_000);
}
