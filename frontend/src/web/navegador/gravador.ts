/**
 * Gravador que corre só no browser (Chrome/Edge), sem o motor instalado.
 *
 * - Fonte: som do sistema (partilha de ecrã com "Partilhar áudio do sistema"),
 *   microfone, ou os dois misturados.
 * - Mede o nível (dBFS) a cada 20 ms; com a divisão por silêncio ligada, fecha a
 *   faixa ao fim de `silencioMin` segundos abaixo do limiar e começa uma nova
 *   quando o som volta (como o motor: -50 dB, 2 s, faixas de pelo menos 3 s).
 * - Cada faixa é escrita aos pedaços (1 s) diretamente num ficheiro .webm (Opus)
 *   da pasta escolhida; o áudio nunca sai do PC.
 */

export type Fonte = 'sistema' | 'microfone' | 'misto';
export type Estado = 'parado' | 'a-espera-de-som' | 'a-gravar' | 'em-pausa';

export interface Opcoes {
    fonte: Fonte;
    dividirPorSilencio: boolean;
    limiarDb: number;
    silencioMin: number;
    faixaMin: number;
}

export const OPCOES_PADRAO: Opcoes = {
    fonte: 'sistema',
    dividirPorSilencio: true,
    limiarDb: -50,
    silencioMin: 2,
    faixaMin: 3,
};

export interface Eventos {
    estado(e: Estado): void;
    nivel(db: number): void;
    faixaGuardada(nome: string): void;
    erro(mensagem: string): void;
}

const MIME = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find(
    (m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m),
);

export const suportaGravacao = (): boolean =>
    !!MIME && !!navigator.mediaDevices?.getDisplayMedia && !!navigator.mediaDevices?.getUserMedia;

const dois = (n: number) => String(n).padStart(2, '0');
function nomeFaixa(): string {
    const d = new Date();
    return `Aguia ${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())} ` +
        `${dois(d.getHours())}-${dois(d.getMinutes())}-${dois(d.getSeconds())}.webm`;
}

async function obterSistema(): Promise<MediaStream> {
    const s = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        // Chrome: mostrar a opção "Partilhar áudio do sistema" já marcada.
        ...({ systemAudio: 'include', selfBrowserSurface: 'exclude' } as object),
    } as DisplayMediaStreamOptions);
    s.getVideoTracks().forEach((t) => t.stop()); // só queremos o som
    if (s.getAudioTracks().length === 0) {
        throw new Error(
            'A partilha não trouxe som. Escolha "Ecrã inteiro" e marque "Partilhar também o áudio do sistema".',
        );
    }
    return s;
}

async function obterMicrofone(): Promise<MediaStream> {
    return navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
}

export class GravadorNavegador {
    private ctx?: AudioContext;
    private fontes: MediaStream[] = [];
    private destino?: MediaStreamAudioDestinationNode;
    private analisador?: AnalyserNode;
    private amostras?: Float32Array<ArrayBuffer>;
    private relogio?: number;
    private gravador?: MediaRecorder;
    private pendentes: Promise<void>[] = [];
    private estadoAtual: Estado = 'parado';
    private inicioFaixa = 0;
    private silencioDesde = 0;

    constructor(
        private pasta: FileSystemDirectoryHandle,
        private opcoes: Opcoes,
        private eventos: Eventos,
    ) {}

    get estado(): Estado {
        return this.estadoAtual;
    }

    private mudar(e: Estado) {
        this.estadoAtual = e;
        this.eventos.estado(e);
    }

    async iniciar(): Promise<void> {
        const { fonte } = this.opcoes;
        if (fonte === 'sistema' || fonte === 'misto') this.fontes.push(await obterSistema());
        if (fonte === 'microfone' || fonte === 'misto') this.fontes.push(await obterMicrofone());

        this.ctx = new AudioContext();
        this.destino = this.ctx.createMediaStreamDestination();
        this.analisador = this.ctx.createAnalyser();
        this.analisador.fftSize = 2048;
        this.amostras = new Float32Array(new ArrayBuffer(this.analisador.fftSize * 4));
        for (const s of this.fontes) {
            const no = this.ctx.createMediaStreamSource(s);
            no.connect(this.destino);
            no.connect(this.analisador);
            // Se o utilizador parar a partilha no browser, paramos a gravação.
            s.getAudioTracks().forEach((t) => (t.onended = () => void this.parar()));
        }

        if (this.opcoes.dividirPorSilencio) {
            this.mudar('a-espera-de-som');
        } else {
            this.novaFaixa();
        }
        this.relogio = window.setInterval(() => this.medir(), 20);
    }

    private medir() {
        if (!this.analisador || !this.amostras) return;
        this.analisador.getFloatTimeDomainData(this.amostras);
        let soma = 0;
        for (const v of this.amostras) soma += v * v;
        const rms = Math.sqrt(soma / this.amostras.length);
        const db = rms > 0 ? 20 * Math.log10(rms) : -120;
        this.eventos.nivel(db);
        if (!this.opcoes.dividirPorSilencio || this.estadoAtual === 'em-pausa') return;

        const agora = performance.now();
        const haSom = db > this.opcoes.limiarDb;
        if (this.estadoAtual === 'a-espera-de-som' && haSom) {
            this.novaFaixa();
        } else if (this.estadoAtual === 'a-gravar') {
            if (haSom) {
                this.silencioDesde = 0;
            } else if (!this.silencioDesde) {
                this.silencioDesde = agora;
            } else if (
                agora - this.silencioDesde >= this.opcoes.silencioMin * 1000 &&
                agora - this.inicioFaixa >= this.opcoes.faixaMin * 1000
            ) {
                this.fecharFaixa();
                this.mudar('a-espera-de-som');
            }
        }
    }

    private novaFaixa() {
        if (!this.destino) return;
        const nome = nomeFaixa();
        const gravador = new MediaRecorder(this.destino.stream, { mimeType: MIME, audioBitsPerSecond: 192000 });
        const ficheiro = this.pasta
            .getFileHandle(nome, { create: true })
            .then((h) => h.createWritable());
        let escrita: Promise<unknown> = ficheiro;
        gravador.ondataavailable = (ev) => {
            if (ev.data.size === 0) return;
            escrita = escrita.then(() => ficheiro).then((w) => w.write(ev.data));
        };
        // Termina quando o ficheiro desta faixa estiver fechado (ou falhar).
        this.pendentes.push(
            new Promise<void>((pronto) => {
                gravador.onstop = () => {
                    escrita
                        .then(() => ficheiro)
                        .then((w) => w.close())
                        .then(() => this.eventos.faixaGuardada(nome))
                        .catch((e) => this.eventos.erro(`Não foi possível guardar ${nome}: ${e?.message ?? e}`))
                        .finally(pronto);
                };
            }),
        );
        gravador.start(1000);
        this.gravador = gravador;
        this.inicioFaixa = performance.now();
        this.silencioDesde = 0;
        this.mudar('a-gravar');
    }

    private fecharFaixa() {
        if (this.gravador && this.gravador.state !== 'inactive') this.gravador.stop();
        this.gravador = undefined;
    }

    /** Fecha a faixa atual e começa outra já (botão "Nova faixa"). */
    dividirAgora() {
        if (this.estadoAtual !== 'a-gravar') return;
        this.fecharFaixa();
        this.novaFaixa();
    }

    pausar() {
        if (this.estadoAtual === 'parado' || this.estadoAtual === 'em-pausa') return;
        if (this.gravador?.state === 'recording') this.gravador.pause();
        this.mudar('em-pausa');
    }

    retomar() {
        if (this.estadoAtual !== 'em-pausa') return;
        if (this.gravador?.state === 'paused') {
            this.gravador.resume();
            this.silencioDesde = 0;
            this.mudar('a-gravar');
        } else {
            this.mudar(this.opcoes.dividirPorSilencio ? 'a-espera-de-som' : 'a-gravar');
            if (!this.opcoes.dividirPorSilencio) this.novaFaixa();
        }
    }

    async parar(): Promise<void> {
        if (this.estadoAtual === 'parado') return;
        window.clearInterval(this.relogio);
        this.fecharFaixa();
        this.fontes.forEach((s) => s.getTracks().forEach((t) => t.stop()));
        this.fontes = [];
        await Promise.all(this.pendentes);
        this.pendentes = [];
        await this.ctx?.close().catch(() => undefined);
        this.ctx = undefined;
        this.eventos.nivel(-120);
        this.mudar('parado');
    }
}
