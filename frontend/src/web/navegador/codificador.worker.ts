/// <reference lib="webworker" />
// Codifica PCM em MP3 (lamejs), Opus (WebCodecs, em contentor Ogg) ou WAV e escreve
// os ficheiros diretamente na pasta escolhida pelo utilizador. Corre num Worker para
// não prender a interface. Uma faixa pode ter várias saídas (ex.: MP3 + Opus).
import { Mp3Encoder } from '@breezystack/lamejs';
import { CodificadorOpus } from './opusOgg';

export type FormatoSaida = 'mp3' | 'wav' | 'opus';

export interface PedidoSaida {
    nome: string;
    formato: FormatoSaida;
    kbps: number;
}

export type PedidoCodificador =
    | { t: 'abrir'; id: number; pasta: FileSystemDirectoryHandle; saidas: PedidoSaida[]; taxa: number }
    | { t: 'pcm'; id: number; l: Float32Array; r: Float32Array }
    | { t: 'fechar'; id: number; descartar: boolean }
    | { t: 'ping'; id: number };

export interface FicheiroFechado {
    nome: string;
    bytes: number;
    ficheiro: File | null;
}

export type RespostaCodificador =
    | { t: 'fechado'; id: number; nome: string; bytes: number; segundos: number; criado: string; ficheiro: File | null; outros: FicheiroFechado[] }
    | { t: 'pong'; id: number }
    | { t: 'descartado'; id: number }
    | { t: 'erro'; id: number; mensagem: string };

interface Saida {
    nome: string;
    formato: FormatoSaida;
    escrita: FileSystemWritableFileStream;
    mp3?: Mp3Encoder;
    opus?: CodificadorOpus;
    bytes: number;
}

interface Ficheiro {
    pasta: FileSystemDirectoryHandle;
    taxa: number;
    saidas: Saida[];
    amostras: number;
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

async function escrever(s: Saida, dados: Uint8Array | Int16Array) {
    if (dados.byteLength === 0) return;
    const copia = new Uint8Array(dados.byteLength);
    copia.set(new Uint8Array(dados.buffer, dados.byteOffset, dados.byteLength));
    await s.escrita.write(copia);
    s.bytes += copia.byteLength;
}

async function escreverOpus(s: Saida) {
    for (const pagina of s.opus!.paginas()) await escrever(s, pagina);
}

async function abrirSaida(pasta: FileSystemDirectoryHandle, p: PedidoSaida, taxa: number): Promise<Saida> {
    const h = await pasta.getFileHandle(p.nome, { create: true });
    const escrita = await h.createWritable();
    const s: Saida = { nome: p.nome, formato: p.formato, escrita, bytes: 0 };
    try {
        if (p.formato === 'mp3') s.mp3 = new Mp3Encoder(2, taxa, p.kbps);
        else if (p.formato === 'opus') {
            s.opus = await CodificadorOpus.criar(taxa, p.kbps);
            await escreverOpus(s); // cabeçalhos OpusHead e OpusTags
        } else await escrever(s, new Uint8Array(cabecalhoWav(taxa, 0)));
    } catch (e) {
        try { await escrita.abort(); } catch { /* ignorar */ }
        try { await pasta.removeEntry(p.nome); } catch { /* ignorar */ }
        throw e;
    }
    return s;
}

async function tratar(p: PedidoCodificador) {
    if (p.t === 'ping') {
        responder({ t: 'pong', id: p.id });
        return;
    }
    if (p.t === 'abrir') {
        const saidas: Saida[] = [];
        try {
            for (const ps of p.saidas) saidas.push(await abrirSaida(p.pasta, ps, p.taxa));
            abertos.set(p.id, { pasta: p.pasta, taxa: p.taxa, saidas, amostras: 0 });
        } catch (e) {
            for (const s of saidas) {
                try { await s.escrita.abort(); } catch { /* ignorar */ }
                try { await p.pasta.removeEntry(s.nome); } catch { /* ignorar */ }
            }
            responder({ t: 'erro', id: p.id, mensagem: `Não foi possível criar ${p.saidas.map((s) => s.nome).join(', ')}: ${(e as Error).message}` });
        }
        return;
    }
    const f = abertos.get(p.id);
    if (!f) return;
    if (p.t === 'pcm') {
        if (f.falhou) return;
        try {
            f.amostras += p.l.length;
            let l16: Int16Array | null = null;
            let r16: Int16Array | null = null;
            for (const s of f.saidas) {
                if (s.opus) {
                    s.opus.codificar(p.l, p.r);
                    await escreverOpus(s);
                    continue;
                }
                l16 ??= paraInt16(p.l);
                r16 ??= paraInt16(p.r);
                if (s.mp3) await escrever(s, s.mp3.encodeBuffer(l16, r16));
                else await escrever(s, intercalar(l16, r16));
            }
        } catch (e) {
            f.falhou = (e as Error).message;
            responder({ t: 'erro', id: p.id, mensagem: `Erro a gravar ${f.saidas[0]?.nome}: ${f.falhou}` });
        }
        return;
    }
    // fechar
    abertos.delete(p.id);
    let erroFecho: string | null = null;
    for (const s of f.saidas) {
        try {
            if (s.mp3) await escrever(s, s.mp3.flush());
            else if (s.opus) {
                await s.opus.terminar();
                await escreverOpus(s);
            } else await s.escrita.write({ type: 'write', position: 0, data: cabecalhoWav(f.taxa, f.amostras * 4) });
            await s.escrita.close();
        } catch (e) {
            try { await s.escrita.abort(); } catch { /* ignorar */ }
            erroFecho ??= `Erro a fechar ${s.nome}: ${(e as Error).message}`;
        }
    }
    if (erroFecho) responder({ t: 'erro', id: p.id, mensagem: erroFecho });
    if (p.descartar || f.falhou || erroFecho) {
        for (const s of f.saidas) {
            try { await f.pasta.removeEntry(s.nome); } catch { /* ignorar */ }
        }
        if (!erroFecho) responder({ t: 'descartado', id: p.id });
        return;
    }
    const fechados: FicheiroFechado[] = [];
    for (const s of f.saidas) {
        let ficheiro: File | null = null;
        try { ficheiro = await (await f.pasta.getFileHandle(s.nome)).getFile(); } catch { /* ignorar */ }
        fechados.push({ nome: s.nome, bytes: s.bytes, ficheiro });
    }
    const [principal, ...outros] = fechados;
    responder({
        t: 'fechado', id: p.id, nome: principal.nome, bytes: principal.bytes, segundos: f.amostras / f.taxa,
        criado: new Date().toISOString(), ficheiro: principal.ficheiro, outros,
    });
}

self.onmessage = (e: MessageEvent<PedidoCodificador>) => {
    const p = e.data;
    fila = fila.then(() => tratar(p)).catch(() => undefined);
};
