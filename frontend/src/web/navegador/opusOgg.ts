// Opus com o codificador do próprio browser (WebCodecs, Chrome/Edge) dentro de um
// contentor Ogg, o mesmo formato .opus que o motor grava com o ffmpeg.
// O Opus trabalha sempre a 48 kHz: o áudio (44,1 kHz) é reamostrado aqui.

const TAXA_OPUS = 48000;
const PRE_SKIP = 312; // atraso do codificador libopus a 48 kHz
const PACOTES_POR_PAGINA = 50; // ~1 s de áudio por página Ogg

// ─── CRC do Ogg (polinómio 0x04c11db7, sem reflexão) ──────────────────────
const TABELA_CRC = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
        let r = i << 24;
        for (let j = 0; j < 8; j++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
        t[i] = r >>> 0;
    }
    return t;
})();

function crcOgg(dados: Uint8Array): number {
    let crc = 0;
    for (let i = 0; i < dados.length; i++) crc = ((crc << 8) ^ TABELA_CRC[((crc >>> 24) ^ dados[i]) & 0xff]) >>> 0;
    return crc >>> 0;
}

/** Suporte do browser: Chrome/Edge com WebCodecs e Opus. */
export async function suportaOpus(): Promise<boolean> {
    try {
        if (typeof AudioEncoder === 'undefined') return false;
        const r = await AudioEncoder.isConfigSupported({ codec: 'opus', sampleRate: TAXA_OPUS, numberOfChannels: 2, bitrate: 96000 });
        return !!r.supported;
    } catch {
        return false;
    }
}

export class CodificadorOpus {
    private enc!: AudioEncoder;
    private serie = (Math.random() * 0xffffffff) >>> 0;
    private sequencia = 0;
    private prontas: Uint8Array[] = [];
    private pacotes: Uint8Array[] = [];
    private amostrasPacotes = 0; // a 48 kHz, só dos pacotes já emitidos
    private amostrasEntrada = 0; // a 48 kHz, áudio real (sem o enchimento final)
    private erro: Error | null = null;
    // reamostragem linear
    private razao: number;
    private fase = 0;
    private restoL = new Float32Array(0);
    private restoR = new Float32Array(0);
    private tempoUs = 0;

    private constructor(private taxaEntrada: number) {
        this.razao = taxaEntrada / TAXA_OPUS;
    }

    static async criar(taxaEntrada: number, kbps: number): Promise<CodificadorOpus> {
        if (!(await suportaOpus())) throw new Error('este browser não grava Opus (use o Chrome ou o Edge atualizados)');
        const c = new CodificadorOpus(taxaEntrada);
        c.enc = new AudioEncoder({
            output: (chunk) => {
                const b = new Uint8Array(chunk.byteLength);
                chunk.copyTo(b);
                c.pacotes.push(b);
                c.amostrasPacotes += Math.round(((chunk.duration ?? 20000) * TAXA_OPUS) / 1e6);
                if (c.pacotes.length >= PACOTES_POR_PAGINA) c.fecharPagina(false);
            },
            error: (e) => { c.erro = e instanceof Error ? e : new Error(String(e)); },
        });
        c.enc.configure({ codec: 'opus', sampleRate: TAXA_OPUS, numberOfChannels: 2, bitrate: kbps * 1000 });
        c.cabecalhos();
        return c;
    }

    private cabecalhos() {
        const head = new Uint8Array(19);
        const v = new DataView(head.buffer);
        head.set(new TextEncoder().encode('OpusHead'), 0);
        v.setUint8(8, 1); // versão
        v.setUint8(9, 2); // canais
        v.setUint16(10, PRE_SKIP, true);
        v.setUint32(12, this.taxaEntrada, true);
        v.setInt16(16, 0, true);
        v.setUint8(18, 0); // mapeamento 0: mono/estéreo
        this.pagina([head], 0, 0x02);
        const fornecedor = new TextEncoder().encode('Aguia Audio Recorder');
        const tags = new Uint8Array(8 + 4 + fornecedor.length + 4);
        const t = new DataView(tags.buffer);
        tags.set(new TextEncoder().encode('OpusTags'), 0);
        t.setUint32(8, fornecedor.length, true);
        tags.set(fornecedor, 12);
        t.setUint32(12 + fornecedor.length, 0, true);
        this.pagina([tags], 0, 0);
    }

    private pagina(pacotes: Uint8Array[], granulo: number, tipo: number) {
        const lacos: number[] = [];
        for (const p of pacotes) {
            let n = p.length;
            while (n >= 255) { lacos.push(255); n -= 255; }
            lacos.push(n);
        }
        const corpo = pacotes.reduce((t, p) => t + p.length, 0);
        const out = new Uint8Array(27 + lacos.length + corpo);
        const v = new DataView(out.buffer);
        out.set([0x4f, 0x67, 0x67, 0x53], 0); // OggS
        v.setUint8(4, 0);
        v.setUint8(5, tipo);
        v.setUint32(6, granulo % 0x100000000, true);
        v.setUint32(10, Math.floor(granulo / 0x100000000), true);
        v.setUint32(14, this.serie, true);
        v.setUint32(18, this.sequencia++, true);
        v.setUint32(22, 0, true);
        v.setUint8(26, lacos.length);
        out.set(lacos, 27);
        let o = 27 + lacos.length;
        for (const p of pacotes) { out.set(p, o); o += p.length; }
        v.setUint32(22, crcOgg(out), true);
        this.prontas.push(out);
    }

    private fecharPagina(fim: boolean) {
        const pacotes = this.pacotes;
        this.pacotes = [];
        // No fim, o grânulo marca o áudio real: o leitor corta o enchimento do último pacote.
        const granulo = PRE_SKIP + (fim ? Math.min(this.amostrasEntrada, this.amostrasPacotes) : this.amostrasPacotes);
        this.pagina(pacotes, granulo, fim ? 0x04 : 0);
    }

    /** Recebe um bloco à taxa de entrada (estéreo, float). */
    codificar(l: Float32Array, r: Float32Array) {
        if (this.erro) throw this.erro;
        const L = new Float32Array(this.restoL.length + l.length);
        L.set(this.restoL); L.set(l, this.restoL.length);
        const R = new Float32Array(this.restoR.length + r.length);
        R.set(this.restoR); R.set(r, this.restoR.length);
        const n = Math.max(0, Math.ceil((L.length - 1 - this.fase) / this.razao));
        if (n > 0) {
            const plano = new Float32Array(n * 2);
            let pos = this.fase;
            for (let k = 0; k < n; k++, pos += this.razao) {
                const i = Math.floor(pos);
                const fr = pos - i;
                plano[k] = L[i] + (L[i + 1] - L[i]) * fr;
                plano[n + k] = R[i] + (R[i + 1] - R[i]) * fr;
            }
            const dados = new AudioData({
                format: 'f32-planar', sampleRate: TAXA_OPUS, numberOfChannels: 2, numberOfFrames: n,
                timestamp: this.tempoUs, data: plano,
            });
            this.enc.encode(dados);
            dados.close();
            this.tempoUs += (n * 1e6) / TAXA_OPUS;
            this.amostrasEntrada += n;
            this.fase = pos;
        }
        const usados = Math.floor(this.fase);
        this.restoL = L.slice(usados);
        this.restoR = R.slice(usados);
        this.fase -= usados;
    }

    /** Páginas Ogg prontas a escrever (esvazia a lista). */
    paginas(): Uint8Array[] {
        const p = this.prontas;
        this.prontas = [];
        return p;
    }

    async terminar() {
        if (this.erro) throw this.erro;
        await this.enc.flush();
        this.enc.close();
        if (this.erro) throw this.erro;
        this.fecharPagina(true);
    }
}
