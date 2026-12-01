// O motor de gravação corre no PC do utilizador e escuta só em 127.0.0.1:8000.
export const MOTOR_URL = 'http://127.0.0.1:8000';

// Instalador mais recente (releases públicas do agente).
export const INSTALADOR_URL =
    'https://github.com/ClaudSystems/aguia-audio-recorder-releases/releases/latest';

export async function motorVersao(timeoutMs = 2000): Promise<string | null> {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
        const r = await fetch(`${MOTOR_URL}/api/version`, { signal: ctrl.signal, cache: 'no-store' });
        if (!r.ok) return null;
        const dados = await r.json().catch(() => ({}));
        return typeof dados.version === 'string' ? dados.version : '?';
    } catch {
        return null;
    } finally {
        clearTimeout(t);
    }
}
