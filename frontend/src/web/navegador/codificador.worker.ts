/// <reference lib="webworker" />
// Codifica PCM em MP3 (lamejs) ou WAV e escreve o ficheiro diretamente na pasta
// escolhida pelo utilizador. Corre num Worker para não prender a interface.
import { Mp3Encoder } from '@breezystack/lamejs';

export type PedidoCodificador =
    | { t: 'abrir'; id: number; pasta: FileSystemDirectoryHandle; nome: string; formato: 'mp3' | 'wav'; taxa: number; kbps: number }
    | { t: 'pcm'; id: number; l: Float32Array; r: Float32Array }
    | { t: 'fechar'; id: number; descartar: boolean }
    | { t: 'ping'; id: number };

export type RespostaCodificador =
    | { t: 'fechado'; id: number; nome: string; bytes: number; segundos: number; criado: string; ficheiro: File | null }
    | { t: 'pong'; id: number }
    | { t: 'descartado'; id: number }
    | { t: 'erro'; id: number; mensagem: string };

interface Ficheiro {
    pasta: FileSystemDirectoryHandle;
    nome: string;
    formato: 'mp3' | 'wav';
    taxa: number;
    escrita: FileSystemWritableFileStream;
    mp3?: Mp3Encoder;
    amostras: number;
    bytes: number;
    falhou?: string;
}

const abertos = new Map<number, Ficheiro>();
let fila: Promise<void> = Promise.resolve();

const responder = (r: RespostaCodificador) => (self as unknown as Worker).postMessage(r);

function paraInt16(f: Float32Array): Int16Array {
    const out = new Int16Array(f.length);
    for (let i = 0; i < f.length; i++) {
        const s = Math.max(-1, Math.min(1, f[i]));
        out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
}

function intercalar(l: Int16Array, r: Int16Array): Int16Array {
    const out = new Int16Array(l.length * 2);
    for (let i = 0; i < l.length; i++) {
        out[2 * i] = l[i];
        out[2 * i + 1] = r[i];
    }
    return out;
}

function cabecalhoWav(taxa: number, bytesDados: number): ArrayBuffer {
    const b = new ArrayBuffer(44);
    const v = new DataView(b);
    const txt = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    txt(0, 'RIFF'); v.setUint32(4, 36 + bytesDados, true); txt(8, 'WAVE');
    txt(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
    v.setUint32(24, taxa, true); v.setUint32(28, taxa * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true);
    txt(36, 'data'); v.setUint32(40, bytesDados, true);
    return b;
}

async function escrever(f: Ficheiro, dados: Uint8Array | Int16Array) {
    if (dados.byteLength === 0) return;
    const copia = new Uint8Array(dados.byteLength);
    copia.set(new Uint8Array(dados.buffer, dados.byteOffset, dados.byteLength));
    await f.escrita.write(copia);
    f.bytes += copia.byteLength;
}

async function tratar(p: PedidoCodificador) {
    if (p.t === 'ping') {
        responder({ t: 'pong', id: p.id });
        return;
    }
    if (p.t === 'abrir') {
        try {
            const h = await p.pasta.getFileHandle(p.nome, { create: true });
            const escrita = await h.createWritable();
            const f: Ficheiro = { pasta: p.pasta, nome: p.nome, formato: p.formato, taxa: p.taxa, escrita, amostras: 0, bytes: 0 };
            if (p.formato === 'mp3') f.mp3 = new Mp3Encoder(2, p.taxa, p.kbps);
            else await escrever(f, new Uint8Array(cabecalhoWav(p.taxa, 0)));
            abertos.set(p.id, f);
        } catch (e) {
            responder({ t: 'erro', id: p.id, mensagem: `Não foi possível criar ${p.nome}: ${(e as Error).message}` });
        }
        return;
    }
    const f = abertos.get(p.id);
    if (!f) return;
    if (p.t === 'pcm') {
        if (f.falhou) return;
        try {
            const l = paraInt16(p.l);
            const r = paraInt16(p.r);
            f.amostras += l.length;
            if (f.mp3) await escrever(f, f.mp3.encodeBuffer(l, r));
            else await escrever(f, intercalar(l, r));
        } catch (e) {
            f.falhou = (e as Error).message;
            responder({ t: 'erro', id: p.id, mensagem: `Erro a gravar ${f.nome}: ${f.falhou}` });
        }
        return;
    }
    // fechar
    abertos.delete(p.id);
    try {
        if (f.mp3) await escrever(f, f.mp3.flush());
        else await f.escrita.write({ type: 'write', position: 0, data: cabecalhoWav(f.taxa, f.amostras * 4) });
        await f.escrita.close();
    } catch (e) {
        try { await f.escrita.abort(); } catch { /* ignorar */ }
        responder({ t: 'erro', id: p.id, mensagem: `Erro a fechar ${f.nome}: ${(e as Error).message}` });
        return;
    }
    if (p.descartar || f.falhou) {
        try { await f.pasta.removeEntry(f.nome); } catch { /* ignorar */ }
        responder({ t: 'descartado', id: p.id });
        return;
    }
    let ficheiro: File | null = null;
    try { ficheiro = await (await f.pasta.getFileHandle(f.nome)).getFile(); } catch { /* ignorar */ }
    responder({ t: 'fechado', id: p.id, nome: f.nome, bytes: f.bytes, segundos: f.amostras / f.taxa, criado: new Date().toISOString(), ficheiro });
}

self.onmessage = (e: MessageEvent<PedidoCodificador>) => {
    const p = e.data;
    fila = fila.then(() => tratar(p)).catch(() => undefined);
};
