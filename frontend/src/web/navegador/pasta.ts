// Pasta de gravação escolhida pelo utilizador (File System Access API, Chrome/Edge).
// O "handle" fica guardado no IndexedDB do site para não ter de escolher de novo.

type Modo = 'read' | 'readwrite';
interface HandlePermissoes extends FileSystemDirectoryHandle {
    queryPermission(o: { mode: Modo }): Promise<PermissionState>;
    requestPermission(o: { mode: Modo }): Promise<PermissionState>;
    values(): AsyncIterable<FileSystemHandle>;
}
declare global {
    interface Window {
        showDirectoryPicker?: (o?: { id?: string; mode?: Modo; startIn?: string }) => Promise<FileSystemDirectoryHandle>;
    }
}

const BD = 'aguia-web';
const LOJA = 'pastas';
const CHAVE = 'gravacoes';

export const suportaPastas = (): boolean => typeof window.showDirectoryPicker === 'function';

function abrirBD(): Promise<IDBDatabase> {
    return new Promise((ok, falha) => {
        const pedido = indexedDB.open(BD, 1);
        pedido.onupgradeneeded = () => pedido.result.createObjectStore(LOJA);
        pedido.onsuccess = () => ok(pedido.result);
        pedido.onerror = () => falha(pedido.error);
    });
}

async function guardar(handle: FileSystemDirectoryHandle): Promise<void> {
    const bd = await abrirBD();
    await new Promise<void>((ok, falha) => {
        const tx = bd.transaction(LOJA, 'readwrite');
        tx.objectStore(LOJA).put(handle, CHAVE);
        tx.oncomplete = () => ok();
        tx.onerror = () => falha(tx.error);
    });
}

export async function pastaGuardada(): Promise<FileSystemDirectoryHandle | null> {
    try {
        const bd = await abrirBD();
        return await new Promise((ok) => {
            const pedido = bd.transaction(LOJA).objectStore(LOJA).get(CHAVE);
            pedido.onsuccess = () => ok((pedido.result as FileSystemDirectoryHandle) ?? null);
            pedido.onerror = () => ok(null);
        });
    } catch {
        return null;
    }
}

/** Nome da pasta que a app sugere (criada dentro da pasta escolhida no seletor, que abre na Música). */
export const PASTA_SUGERIDA = 'Águia Gravações';

/**
 * Abre o seletor do browser (começa na pasta Música).
 * Com `sugerida`, cria (ou reaproveita) a subpasta "Águia Gravações" dentro da pasta escolhida,
 * para o utilizador só ter de carregar em "Selecionar pasta". Sem `sugerida`, usa a pasta escolhida tal como está.
 */
export async function escolherPasta(sugerida = false): Promise<FileSystemDirectoryHandle> {
    let handle = await window.showDirectoryPicker!({ id: 'aguia-gravacoes', mode: 'readwrite', startIn: 'music' });
    if (sugerida && handle.name !== PASTA_SUGERIDA) {
        handle = await handle.getDirectoryHandle(PASTA_SUGERIDA, { create: true });
    }
    await guardar(handle);
    return handle;
}

/** true se já temos permissão de escrita; com pedir=true pergunta ao utilizador (precisa de um clique). */
export async function temPermissao(handle: FileSystemDirectoryHandle, pedir = false): Promise<boolean> {
    const h = handle as HandlePermissoes;
    if ((await h.queryPermission({ mode: 'readwrite' })) === 'granted') return true;
    if (!pedir) return false;
    return (await h.requestPermission({ mode: 'readwrite' })) === 'granted';
}

export interface Faixa {
    nome: string;
    tamanho: number;
    criada: number;
}

export async function listarFaixas(handle: FileSystemDirectoryHandle): Promise<Faixa[]> {
    const faixas: Faixa[] = [];
    for await (const entrada of (handle as HandlePermissoes).values()) {
        if (entrada.kind !== 'file' || !/\.(webm|ogg|opus|mp3|wav)$/i.test(entrada.name)) continue;
        const ficheiro = await (entrada as FileSystemFileHandle).getFile();
        faixas.push({ nome: entrada.name, tamanho: ficheiro.size, criada: ficheiro.lastModified });
    }
    return faixas.sort((a, b) => b.criada - a.criada);
}

export async function urlDaFaixa(handle: FileSystemDirectoryHandle, nome: string): Promise<string> {
    const f = await (await handle.getFileHandle(nome)).getFile();
    return URL.createObjectURL(f);
}
