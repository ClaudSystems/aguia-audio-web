// Chamadas à API do servidor web (mesmo domínio; o cookie de sessão vai sozinho).
export interface Conta {
    id: number;
    email: string;
    email_verificado: boolean;
}

export async function api<T = unknown>(
    caminho: string,
    opcoes: { metodo?: string; corpo?: unknown } = {},
): Promise<T> {
    const { metodo = 'GET', corpo } = opcoes;
    const r = await fetch(`/api${caminho}`, {
        method: metodo,
        credentials: 'same-origin',
        headers: corpo ? { 'Content-Type': 'application/json' } : undefined,
        body: corpo ? JSON.stringify(corpo) : undefined,
    });
    if (r.status === 204) return null as T;
    const dados = await r.json().catch(() => ({}));
    if (!r.ok) {
        const detalhe = Array.isArray(dados.detail)
            ? 'Verifique os campos: a senha precisa de pelo menos 8 caracteres.'
            : typeof dados.detail === 'object' && dados.detail ? dados.detail.message : dados.detail;
        throw new Error(detalhe || 'Ocorreu um erro. Tente de novo.');
    }
    return dados as T;
}
