// "Motor dentro do browser": responde às mesmas ordens que o motor instalado
// (WebSocket ws://127.0.0.1:8000/ws e pedidos http://127.0.0.1:8000/api/...),
// para a consola desktop (App) funcionar igual sem instalar nada.
// Grava com o Web Audio, codifica em MP3 (ou WAV) num Worker e escreve as faixas
// na pasta que o utilizador escolheu (File System Access API, Chrome/Edge).
import { escolherPasta, pastaGuardada, suportaPastas, temPermissao } from './pasta';
import type { PedidoCodificador, PedidoSaida, RespostaCodificador } from './codificador.worker';
import { suportaOpus } from './opusOgg';
import { api } from '../api';
import { ContadorCortes, CortesGratis, LIMITE_CORTES_SEG } from '../../utils/cortesGratis';

const BASE_HTTP = 'http://127.0.0.1:8000';
const BASE_WS = 'ws://127.0.0.1:8000';
const EXT_AUDIO = /\.(mp3|wav|opus|ogg|webm)$/i;
const VERSAO = 'web';

const TAXA = 44100;
const DIAS_TESTE = 30;
const EQ_FREQ = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const EQ_MAX_PRESETS = 5;
const BLOCO = 4096;

type Fonte = 'system' | 'microphone' | 'mixed';
interface EstadoTeste {
    active: boolean;
    started: boolean;
    days_remaining: number;
    trial_start?: number;
    trial_duration_days: number;
    started_now?: boolean;
}
type Msg = { type: string; data?: unknown };
interface EstadoAssinatura {
    ligada: boolean;
    ativa: boolean;
    loja_url: string;
    planos: { id: string; nome: string; periodo: string }[];
    plano?: string | null;
    expira_em?: number | null;
    chave_fim?: string;
    renovar_url?: string | null;
    erro?: string | null;
    mensagem?: string | null;
}

interface Gravacao {
    ctx: AudioContext;
    fluxos: MediaStream[];
    no: AudioWorkletNode;
    analisador: AnalyserNode;
    entrada: GainNode;
    filtros: BiquadFilterNode[];
    ganhoSistema?: GainNode;
    ganhoMic?: GainNode;
    inicio: number;
    pausadoEm: number | null;
    pausaTotal: number;
    faixa: { id: number; amostras: number } | null;
    dir: FileSystemDirectoryHandle;
    opus: boolean; // o browser sabe codificar Opus
    silencioContinuo: number; // para a paragem automática por silêncio
    somRetoma: number;
    autoPausado: boolean;
    silencio: number;
    anterior: { l: Float32Array; r: Float32Array } | null;
    temporizador?: number;
    dispositivo: string;
    cortes: ContadorCortes; // plano grátis: cortes automáticos até 45 min por gravação
}

interface Registo {
    id: string;
    filename: string;
    size: number;
    created: string;
    folder: string;
}

// ─── Leitura e escrita de definições (o que o motor guarda em disco) ─────────
function ler<T>(chave: string, padrao: T): T {
    try {
        const v = localStorage.getItem(chave);
        return v ? { ...padrao, ...JSON.parse(v) } : padrao;
    } catch {
        return padrao;
    }
}
function escrever(chave: string, valor: unknown) {
    try { localStorage.setItem(chave, JSON.stringify(valor)); } catch { /* ignorar */ }
}

const CODIGO_WORKLET = `
class CapturaAguia extends AudioWorkletProcessor {
  constructor() { super(); this.n = 0; this.l = new Float32Array(${BLOCO}); this.r = new Float32Array(${BLOCO}); }
  process(inputs) {
    const ent = inputs[0];
    if (!ent || ent.length === 0) return true;
    const a = ent[0], b = ent[1] || ent[0];
    let i = 0;
    while (i < a.length) {
      const k = Math.min(a.length - i, ${BLOCO} - this.n);
      this.l.set(a.subarray(i, i + k), this.n);
      this.r.set(b.subarray(i, i + k), this.n);
      this.n += k; i += k;
      if (this.n === ${BLOCO}) {
        this.port.postMessage({ l: this.l, r: this.r }, [this.l.buffer, this.r.buffer]);
        this.l = new Float32Array(${BLOCO}); this.r = new Float32Array(${BLOCO}); this.n = 0;
      }
    }
    return true;
  }
}
registerProcessor('captura-aguia', CapturaAguia);
`;

function nomeFaixa(indice: number, ext: string): string {
    const d = new Date();
    const p = (n: number, t = 2) => String(n).padStart(t, '0');
    const carimbo = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}_${p(d.getMilliseconds(), 3)}`;
    return `aguia_${carimbo}${indice > 0 ? `_${indice}` : ''}.${ext}`;
}

function nivelDb(l: Float32Array, r: Float32Array): number {
    let soma = 0;
    for (let i = 0; i < l.length; i++) soma += l[i] * l[i] + r[i] * r[i];
    return 20 * Math.log10(Math.sqrt(soma / (2 * l.length)) + 1e-10);
}

export class MotorNavegador {
    private clientes = new Set<SocketMotor>();
    private ouvintes = new Set<() => void>();
    private codificador: Worker | null = null;
    private proximoId = 1;
    private g: Gravacao | null = null;
    private faixasSessao = 0;
    private urls = new Map<string, string>();
    private versoes = new Map<string, string>(); // nome -> tamanho:data, para reaproveitar o URL

    pasta: FileSystemDirectoryHandle | null = null;
    permissao = false;
    /** true depois de ler a pasta guardada (evita mostrar o assistente a quem já tem pasta). */
    pastaLida = false;
    /** O utilizador clicou "Gravar" sem pasta ou sem permissão: a barra abre o assistente da pasta. */
    pedidoPasta = 0;
    pastaAtiva = 'main';
    autoSplit = true;
    fonte: Fonte = 'system';
    mixRatio = 0.5;
    volumeMic = 1.0;
    volumeEntrada = 0.8;
    mp3Kbps = 192;
    // Corte por silêncio: vem do painel "Configurações de silêncio" (set_silence_config).
    limiarDb = -42;
    autoPararSeg = 0; // Smart Cut: 0 = desligado
    silencioMin = 1.8;
    faixaMin = 5.0;
    formatoSaida: 'mp3' | 'opus' | 'both' = 'mp3';
    opusKbps = 96;
    private opusOk: Promise<boolean> = suportaOpus();
    espectro = true;
    webm = 0;
    eqLigado = false;
    eqGanhos: number[] = EQ_FREQ.map(() => 0);
    eqPresets: { name: string; gains_db: number[] }[] = [];

    constructor() {
        const cfg = ler('aguia.motorweb.estado.v1', {
            pastaAtiva: 'main', autoSplit: true, fonte: 'system' as Fonte, mixRatio: 0.5, volumeMic: 1, volumeEntrada: 0.8,
        });
        Object.assign(this, cfg);
        const eq = ler('aguia.motorweb.eq.v1', { ligado: false, ganhos: EQ_FREQ.map(() => 0), presets: [] as { name: string; gains_db: number[] }[] });
        this.eqLigado = eq.ligado;
        this.eqGanhos = eq.ganhos.length === EQ_FREQ.length ? eq.ganhos : EQ_FREQ.map(() => 0);
        this.eqPresets = eq.presets;
        const def = ler<Record<string, unknown>>('aguia.motorweb.definicoes.v1', {});
        if (typeof def.mp3Bitrate === 'string') this.mp3Kbps = parseInt(def.mp3Bitrate, 10) || 192;
        if (typeof def.enableSpectrum === 'boolean') this.espectro = def.enableSpectrum;
        this.lerFormato(def);
        void this.carregarPasta();
        void this.teste();
        void this.assinatura();
    }

    /** Formato e qualidade escolhidos nas definições (Concluído grava-os em /api/settings). */
    private lerFormato(def: Record<string, unknown>) {
        if (def.outputFormat === 'mp3' || def.outputFormat === 'opus' || def.outputFormat === 'both') this.formatoSaida = def.outputFormat;
        if (typeof def.opusBitrate === 'string') this.opusKbps = parseInt(def.opusBitrate, 10) || 96;
        if (typeof def.mp3Bitrate === 'string') this.mp3Kbps = parseInt(def.mp3Bitrate, 10) || this.mp3Kbps;
    }

    // ─── Estado para a barra do modo browser ──────────────────────────────
    aoMudar(f: () => void): () => void {
        this.ouvintes.add(f);
        return () => this.ouvintes.delete(f);
    }
    private mudou() {
        this.ouvintes.forEach((f) => f());
    }
    private guardarEstado() {
        escrever('aguia.motorweb.estado.v1', {
            pastaAtiva: this.pastaAtiva, autoSplit: this.autoSplit, fonte: this.fonte,
            mixRatio: this.mixRatio, volumeMic: this.volumeMic, volumeEntrada: this.volumeEntrada,
        });
    }
    get gravando() {
        return this.g !== null;
    }

    private async carregarPasta() {
        if (!suportaPastas()) return;
        this.pasta = await pastaGuardada();
        this.permissao = this.pasta ? await temPermissao(this.pasta) : false;
        this.pastaLida = true;
        this.mudou();
        if (this.permissao) await this.atualizarListas();
    }

    /** Precisa de um clique do utilizador. */
    async escolherPasta(sugerida = false): Promise<void> {
        this.pasta = await escolherPasta(sugerida);
        this.permissao = await temPermissao(this.pasta, true);
        this.pastaAtiva = 'main';
        this.guardarEstado();
        this.mudou();
        this.emitir('directory_set', { success: true, directory: this.pasta.name });
        await this.atualizarListas();
        this.emitirEstado();
    }

    /** Precisa de um clique do utilizador. */
    async autorizarPasta(): Promise<void> {
        if (!this.pasta) return this.escolherPasta();
        this.permissao = await temPermissao(this.pasta, true);
        this.mudou();
        if (this.permissao) await this.atualizarListas();
    }

    // ─── Teste Pro de 30 dias (como na app desktop), um por conta, no servidor ───
    private estadoTeste: EstadoTeste = { active: false, started: false, days_remaining: 0, trial_duration_days: DIAS_TESTE };
    private testeLido = false;
    private async teste(iniciar = false): Promise<EstadoTeste> {
        try {
            this.estadoTeste = await api<EstadoTeste>(iniciar ? '/teste/iniciar' : '/teste', iniciar ? { metodo: 'POST' } : {});
            this.testeLido = true;
            this.reporCortes();
        } catch {
            /* sem rede ou sem sessão: fica o último estado conhecido */
        }
        return this.estadoTeste;
    }
    // ─── Assinatura da versão online (mensal/anual, App Manager), na conta ───
    private estadoAssinatura: EstadoAssinatura | null = null;
    private async assinatura(): Promise<EstadoAssinatura | null> {
        try {
            this.estadoAssinatura = await api<EstadoAssinatura>('/assinatura');
            this.reporCortes();
        } catch {
            /* sem rede ou sem sessão: fica o último estado conhecido */
        }
        return this.estadoAssinatura;
    }
    /** Mesmo formato que license em /api/premium/status do motor (LicenseInfo). */
    private licenca(a: EstadoAssinatura | null) {
        if (!a || !a.ligada) return null;
        return {
            active: a.ativa, pro: a.ativa, reason: a.erro ?? null, policy: a.plano ?? null, trial: false, entitlements: a.ativa ? ['pro'] : [],
            license_expires_at: a.expira_em ?? null, certificate_expires_at: null, key_hint: a.chave_fim ?? null, needs_internet: false,
            last_error: a.erro ?? null, last_error_message: a.mensagem ?? null, store_url: a.loja_url, redeem_url: '',
            plans: a.planos, renew_url: a.renovar_url ?? null,
        };
    }
    private get temPro() {
        return this.estadoTeste.active || !!this.estadoAssinatura?.ativa;
    }

    // ─── Plano grátis: cortes automáticos até 45 min por gravação ─────────────
    /** Cortes a valer agora: a escolha do utilizador, menos quando o limite grátis desta gravação acabou. */
    private get cortando() {
        return this.autoSplit && !this.g?.cortes.limitado(this.temPro);
    }
    private cortesGratis(): CortesGratis {
        const c = this.g?.cortes;
        return { limit_seconds: LIMITE_CORTES_SEG, used_seconds: c?.usados(this.temPro) ?? 0, reached: !!c?.limitado(this.temPro) };
    }
    private contarCortes(segs: number) {
        const mudou = this.g!.cortes.somar(segs, this.temPro, this.testeLido && this.estadoAssinatura !== null);
        if (!mudou) return;
        // Perto do fim, confirmar o plano outra vez: a pessoa pode ter pago entretanto.
        if (mudou === 'quase') { void this.assinatura(); void this.teste(); }
        this.emitir('free_split', this.cortesGratis());
        if (mudou === 'fim') this.emitir('split_mode_changed', { auto_split: this.cortando });
    }
    /** Pagou a meio de uma gravação já no limite: os cortes voltam sem ter de parar. */
    private reporCortes() {
        if (!this.g?.cortes.avisou || !this.temPro) return;
        this.emitir('free_split', this.cortesGratis());
        this.emitir('split_mode_changed', { auto_split: this.cortando });
    }

    // ─── EQ de 10 bandas na entrada (como o motor) ───────────────────────────
    private estadoEq() {
        return {
            enabled: this.eqLigado, frequencies: EQ_FREQ, gains_db: this.eqGanhos, q: 1.0, gain_min: -12, gain_max: 12,
            custom_presets: this.eqPresets, max_custom_presets: EQ_MAX_PRESETS,
        };
    }
    private aplicarEq() {
        escrever('aguia.motorweb.eq.v1', { ligado: this.eqLigado, ganhos: this.eqGanhos, presets: this.eqPresets });
        this.g?.filtros.forEach((f, i) => { f.gain.value = this.eqLigado ? this.eqGanhos[i] : 0; });
    }

    // ─── Ligação dos clientes ───────────────────────────────────────────────
    ligar(s: SocketMotor) {
        this.clientes.add(s);
        s.receber({ type: 'status', data: this.estado() });
        s.receber({ type: 'memory_info', data: { available_gb: 0, estimate_hours: 0 } });
    }
    desligar(s: SocketMotor) {
        this.clientes.delete(s);
    }
    private emitir(type: string, data?: unknown) {
        const m: Msg = { type, data };
        this.clientes.forEach((c) => c.receber(m));
    }
    private emitirEstado() {
        this.emitir('status', this.estado());
    }
    private erro(mensagem: string) {
        this.emitir('error', { message: mensagem });
    }
    private aviso(code: string, message: string, level: 'info' | 'warning' = 'warning') {
        this.emitir('notice', { code, level, message });
    }

    estado() {
        const g = this.g;
        const decorrido = g
            ? (performance.now() - g.inicio - g.pausaTotal - (g.pausadoEm ? performance.now() - g.pausadoEm : 0)) / 1000
            : 0;
        const nomeFonte = this.fonte === 'microphone' ? 'Microfone (browser)' : this.fonte === 'mixed' ? '' : 'Som partilhado no browser';
        return {
            recording: g !== null,
            paused: !!g?.pausadoEm,
            monitoring: false,
            level: -60,
            tracks_saved: this.faixasSessao,
            output_dir: this.pasta?.name ?? '',
            device: g?.dispositivo ?? null,
            auto_split: this.cortando,
            free_split: this.cortesGratis(),
            processing_state: 'idle',
            processing_progress: 0,
            auto_stop_silence_seconds: this.autoPararSeg,
            continuous_silence_seconds: g?.silencioContinuo ?? 0,
            auto_paused: !!g?.autoPausado,
            enable_spectrum: this.espectro,
            eq: this.estadoEq(),
            active_folder: this.pastaAtiva,
            ignore_windows_sounds: false,
            pycaw_available: false,
            recording_elapsed_seconds: Math.max(0, decorrido),
            audio_source: this.fonte,
            audio_source_info: this.fonte === 'mixed'
                ? { system_device: 'Som partilhado no browser', mic_device: 'Microfone (browser)' }
                : { device_name: nomeFonte },
            mix_ratio: this.mixRatio,
            mic_volume: this.volumeMic,
            send_logs: false,
        };
    }

    // ─── Pastas e ficheiros ───────────────────────────────────────────────────
    private async dirDe(folder: string | null | undefined, criar = false): Promise<FileSystemDirectoryHandle | null> {
        if (!this.pasta) return null;
        if (!folder || folder === 'main') return this.pasta;
        try {
            return await this.pasta.getDirectoryHandle(folder.split(/[\\/]/).pop()!, { create: criar });
        } catch {
            return null;
        }
    }

    private async listarPastas() {
        const out: { name: string; path: string; track_count: number }[] = [];
        if (!this.pasta || !this.permissao) return out;
        for await (const e of (this.pasta as unknown as { values(): AsyncIterable<FileSystemHandle> }).values()) {
            if (e.kind !== 'directory') continue;
            let n = 0;
            for await (const f of (e as unknown as { values(): AsyncIterable<FileSystemHandle> }).values()) {
                if (f.kind === 'file' && EXT_AUDIO.test(f.name)) n++;
            }
            out.push({ name: e.name, path: e.name, track_count: n });
        }
        return out.sort((a, b) => a.name.localeCompare(b.name));
    }

    private async listarGravacoes(): Promise<Registo[]> {
        const out: Registo[] = [];
        if (!this.pasta || !this.permissao) return out;
        // Reaproveita o URL dos ficheiros que não mudaram: revogá-lo cortava a faixa que está a tocar.
        // Os mapas novos só substituem os antigos no fim: durante a leitura da pasta os URLs continuam válidos.
        const antigos = this.urls;
        const versoesAntigas = this.versoes;
        const urls = new Map<string, string>();
        const versoes = new Map<string, string>();
        let webm = 0;
        const varrer = async (dir: FileSystemDirectoryHandle, folder: string) => {
            for await (const e of (dir as unknown as { values(): AsyncIterable<FileSystemHandle> }).values()) {
                if (e.kind !== 'file' || !EXT_AUDIO.test(e.name)) continue;
                try {
                    const f = await (e as FileSystemFileHandle).getFile();
                    if (/\.webm$/i.test(e.name)) webm++;
                    const versao = `${f.size}:${f.lastModified}`;
                    const antigo = antigos.get(e.name);
                    urls.set(e.name, antigo && versoesAntigas.get(e.name) === versao ? antigo : URL.createObjectURL(f));
                    versoes.set(e.name, versao);
                    out.push({ id: e.name, filename: e.name, size: f.size, created: new Date(f.lastModified).toISOString(), folder });
                } catch { /* ficheiro a ser escrito */ }
            }
        };
        await varrer(this.pasta, 'main');
        for await (const e of (this.pasta as unknown as { values(): AsyncIterable<FileSystemHandle> }).values()) {
            if (e.kind === 'directory') await varrer(e as FileSystemDirectoryHandle, e.name);
        }
        // Revoga só o que deixou de existir ou mudou (e não foi entretanto reposto por outra leitura).
        const emUso = new Set(urls.values());
        this.urls.forEach((u) => { if (!emUso.has(u)) URL.revokeObjectURL(u); });
        this.urls = urls;
        this.versoes = versoes;
        if (webm !== this.webm) {
            this.webm = webm;
            this.mudou();
        }
        return out.sort((a, b) => b.created.localeCompare(a.created));
    }

    async atualizarListas() {
        this.emitir('folders', await this.listarPastas());
        this.emitir('recordings', await this.listarGravacoes());
        if (this.pasta) this.emitir('directory_info', { directory: this.pasta.name });
    }

    /** URL para o leitor tocar uma faixa da pasta. */
    urlAudio(nome: string): string | undefined {
        return this.urls.get(nome);
    }

    private async procurar(nome: string, folder?: string | null): Promise<{ dir: FileSystemDirectoryHandle; h: FileSystemFileHandle } | null> {
        const tentar = async (dir: FileSystemDirectoryHandle | null) => {
            if (!dir) return null;
            try { return { dir, h: await dir.getFileHandle(nome) }; } catch { return null; }
        };
        const direto = await tentar(await this.dirDe(folder));
        if (direto) return direto;
        for (const p of await this.listarPastas()) {
            const r = await tentar(await this.dirDe(p.name));
            if (r) return r;
        }
        return tentar(this.pasta);
    }

    private async renomear(antigo: string, novo: string) {
        const r = await this.procurar(antigo);
        if (!r) return;
        // A consola acrescenta sempre ".mp3"; manter a extensão verdadeira do ficheiro.
        const ext = antigo.match(EXT_AUDIO)?.[0] ?? '';
        let alvo = novo.replace(/[\\/:*?"<>|]/g, '_').replace(EXT_AUDIO, '') + ext;
        if (alvo === antigo) return;
        const h = r.h as FileSystemFileHandle & { move?: (n: string) => Promise<void> };
        try {
            if (h.move) { await h.move(alvo); return; }
        } catch { /* cair na cópia */ }
        const destino = await r.dir.getFileHandle(alvo, { create: true });
        const w = await destino.createWritable();
        await (await r.h.getFile()).stream().pipeTo(w);
        await r.dir.removeEntry(antigo);
    }

    // ─── Ordens (as mesmas do motor) ──────────────────────────────────────────
    async ordem(d: Record<string, unknown>) {
        const a = String(d.action ?? '');
        const precisaPro = (msg: string) => this.emitir('eq_locked', { message: msg, reason: 'no_pro_access' });
        const soMotor = 'Esta função precisa do motor instalado.';
        switch (a) {
            case 'start':
                this.iniciar();
                return;
            case 'stop':
                this.emitir('stop_ack');
                await this.parar();
                return;
            case 'pause':
                this.alternarPausa();
                this.emitirEstado();
                return;
            case 'split_now':
                this.dividir();
                return;
            case 'get_status':
                this.emitirEstado();
                return;
            case 'get_recordings':
                this.emitir('recordings', await this.listarGravacoes());
                return;
            case 'get_folders':
                this.emitir('folders', await this.listarPastas());
                return;
            case 'get_root_directory':
                this.emitir('directory_info', { directory: this.pasta?.name ?? '' });
                return;
            case 'set_root_directory':
                // Na consola é uma caixa de texto; no browser só se pode escolher a pasta no seletor.
                try {
                    await this.escolherPasta();
                } catch {
                    this.emitir('directory_set', { success: false, directory: this.pasta?.name ?? '' });
                }
                return;
            case 'create_folder': {
                const nome = String(d.name ?? '').trim().replace(/[\\/:*?"<>|]/g, '_');
                if (nome && nome.toLowerCase() !== 'main') await this.dirDe(nome, true);
                this.emitir('folders', await this.listarPastas());
                return;
            }
            case 'set_output_folder': {
                const f = String(d.folder ?? 'main') || 'main';
                const dir = await this.dirDe(f, true);
                const ok = dir !== null;
                if (ok) {
                    this.pastaAtiva = f;
                    // As faixas seguintes desta gravação vão para a nova pasta.
                    if (this.g) this.g.dir = dir;
                }
                this.guardarEstado();
                this.emitir('folder_set', { folder: this.pastaAtiva, success: ok });
                this.emitirEstado();
                return;
            }
            case 'delete_folder': {
                const f = String(d.folder ?? '');
                let res: { success: boolean; error?: string } = { success: false, error: 'pasta inválida' };
                if (this.pasta && f && f !== 'main') {
                    try {
                        await this.pasta.removeEntry(f, { recursive: true });
                        res = { success: true };
                        if (this.pastaAtiva === f) this.pastaAtiva = 'main';
                    } catch (e) {
                        res = { success: false, error: (e as Error).message };
                    }
                }
                this.emitir('folder_deleted', res);
                this.emitir('folders', await this.listarPastas());
                this.emitir('recordings', await this.listarGravacoes());
                return;
            }
            case 'delete': {
                const r = await this.procurar(String(d.filename ?? ''), d.folder as string);
                if (r) { try { await r.dir.removeEntry(r.h.name); } catch { /* ignorar */ } }
                this.emitir('recordings', await this.listarGravacoes());
                return;
            }
            case 'delete_all':
                if (this.pasta) {
                    for await (const e of (this.pasta as unknown as { values(): AsyncIterable<FileSystemHandle> }).values()) {
                        if (e.kind === 'file' && EXT_AUDIO.test(e.name)) {
                            try { await this.pasta.removeEntry(e.name); } catch { /* ignorar */ }
                        }
                    }
                }
                this.emitir('recordings', await this.listarGravacoes());
                return;
            case 'move_track':
                this.emitir('move_track_done', await this.mover(String(d.filename ?? ''), String(d.from ?? 'main'), String(d.to ?? 'main')));
                this.emitir('recordings', await this.listarGravacoes());
                this.emitir('folders', await this.listarPastas());
                return;
            case 'rename':
                try { await this.renomear(String(d.filename ?? ''), String(d.new_name ?? '')); } catch (e) { this.erro(`Erro ao mudar o nome: ${(e as Error).message}`); }
                this.emitir('recordings', await this.listarGravacoes());
                return;
            case 'enable_auto_split':
            case 'disable_auto_split':
                this.autoSplit = a === 'enable_auto_split';
                this.guardarEstado();
                this.emitir('split_mode_changed', { auto_split: this.cortando });
                if (this.autoSplit && !this.cortando) this.emitir('free_split', this.cortesGratis());
                return;
            case 'set_input_volume':
                this.volumeEntrada = Math.max(0, Math.min(2, Number(d.volume ?? 80) / 100));
                if (this.g) this.g.entrada.gain.value = this.volumeEntrada;
                this.guardarEstado();
                return;
            case 'set_output_volume':
                return;
            case 'set_recording_timer': {
                const min = Number(d.minutes ?? 0);
                if (this.g) {
                    window.clearTimeout(this.g.temporizador);
                    if (min > 0) this.g.temporizador = window.setTimeout(() => { this.emitir('stop_ack'); void this.parar(); }, min * 60000);
                }
                this.emitir('timer_set', { minutes: min });
                return;
            }
            case 'set_audio_source': {
                const f = String(d.source ?? 'system');
                if (f === 'system' || f === 'microphone' || f === 'mixed') this.fonte = f;
                this.guardarEstado();
                this.emitirEstado();
                return;
            }
            case 'set_mix_ratio':
                this.mixRatio = Math.max(0, Math.min(1, Number(d.ratio ?? 0.5)));
                this.aplicarMistura();
                this.guardarEstado();
                this.emitirEstado();
                return;
            case 'set_mic_volume':
                this.volumeMic = Math.max(0, Math.min(2, Number(d.volume ?? 1)));
                this.aplicarMistura();
                this.guardarEstado();
                this.emitirEstado();
                return;
            case 'set_mp3_bitrate': {
                const b = String(d.bitrate ?? '128k');
                if (b !== '128k' && !this.temPro) { precisaPro('Qualidade alta é Pro. Free: 128k.'); return; }
                if (['128k', '192k', '256k', '320k'].includes(b)) this.mp3Kbps = parseInt(b, 10);
                this.emitirEstado();
                return;
            }
            case 'set_output_format': {
                const f = d.format;
                if (f !== 'mp3' && f !== 'opus' && f !== 'both') return;
                if (f !== 'mp3') {
                    if (!this.temPro) { precisaPro('Opus é uma funcionalidade Pro.'); return; }
                    if (!(await this.opusOk)) {
                        this.aviso('so_motor', 'Este browser não grava Opus; as gravações ficam em MP3. Use o Chrome ou o Edge atualizados, ou instale o motor.', 'warning');
                    }
                }
                this.formatoSaida = f;
                this.emitirEstado();
                return;
            }
            case 'get_eq_state':
                this.emitir('eq_state', this.estadoEq());
                return;
            case 'set_eq_enabled':
            case 'set_eq_bands':
            case 'reset_eq':
            case 'save_eq_preset':
            case 'delete_eq_preset': {
                if (!this.temPro) {
                    precisaPro('Funcionalidade Pro. Ativa uma licenca.');
                    this.emitir('eq_state', this.estadoEq());
                    return;
                }
                if (a === 'set_eq_enabled') this.eqLigado = !!d.enabled;
                if (a === 'set_eq_bands' && Array.isArray(d.bands) && d.bands.length === EQ_FREQ.length) {
                    this.eqGanhos = (d.bands as unknown[]).map((v) => Math.max(-12, Math.min(12, Number(v) || 0)));
                }
                if (a === 'reset_eq') this.eqGanhos = EQ_FREQ.map(() => 0);
                if (a === 'save_eq_preset') {
                    const nome = String(d.name ?? '').trim();
                    const ganhos = Array.isArray(d.gains_db) && d.gains_db.length === EQ_FREQ.length ? (d.gains_db as number[]) : [...this.eqGanhos];
                    let res: { success: boolean; error?: string } = { success: true };
                    if (!nome) res = { success: false, error: 'Nome vazio' };
                    else if (this.eqPresets.length >= EQ_MAX_PRESETS) res = { success: false, error: `Máximo de ${EQ_MAX_PRESETS} presets atingido` };
                    else if (this.eqPresets.some((p) => p.name.toLowerCase() === nome.toLowerCase())) res = { success: false, error: 'Já existe um preset com esse nome' };
                    else this.eqPresets = [...this.eqPresets, { name: nome, gains_db: ganhos }];
                    this.emitir('eq_preset_saved', res);
                }
                if (a === 'delete_eq_preset') {
                    const nome = String(d.name ?? '');
                    const antes = this.eqPresets.length;
                    this.eqPresets = this.eqPresets.filter((p) => p.name !== nome);
                    this.emitir('eq_preset_deleted', antes !== this.eqPresets.length ? { success: true } : { success: false, error: 'Preset não encontrado' });
                }
                this.aplicarEq();
                this.emitir('eq_state', this.estadoEq());
                return;
            }
            case 'set_enable_spectrum':
                this.espectro = !!d.enabled;
                this.emitirEstado();
                return;
            case 'set_opus_bitrate': {
                if (!this.temPro) { precisaPro('Opus é Pro.'); return; }
                const b = parseInt(String(d.bitrate ?? '96k'), 10);
                if ([64, 96, 128, 192].includes(b)) this.opusKbps = b;
                return;
            }
            case 'set_silence_config': {
                const n = (v: unknown, min: number, max: number, def: number) => {
                    const x = Number(v);
                    return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : def;
                };
                this.limiarDb = n(d.threshold_db, -80, -10, this.limiarDb);
                this.silencioMin = n(d.min_silence, 0.3, 10, this.silencioMin);
                this.faixaMin = n(d.min_track, 1, 60, this.faixaMin);
                return;
            }
            case 'set_auto_stop_silence':
            case 'set_ignore_windows_sounds':
                if (!this.temPro) { precisaPro('Funcionalidade Pro.'); return; }
                if (a === 'set_auto_stop_silence') {
                    const sgs = Number(d.seconds ?? 0);
                    this.autoPararSeg = Number.isFinite(sgs) && sgs > 0 ? Math.min(3600, sgs) : 0;
                    this.emitirEstado();
                }
                // set_ignore_windows_sounds: só existe no Windows com o motor; no browser não se aplica.
                return;
            case 'harmonize_folder':
                this.emitir('harmonize_done', { success: false, error: soMotor });
                return;
            case 'edit_track':
                await this.editar(d);
                return;
            case 'compress_track':
                await this.comprimir(d);
                return;
            case 'clear_harmonize':
                this.emitir('recordings', await this.listarGravacoes());
                return;
            default:
                this.emitir('response', { success: true });
        }
    }

    // ─── Pedidos HTTP ───────────────────────────────────────────────────────
    async http(url: string, init?: RequestInit): Promise<Response> {
        const caminho = url.slice(BASE_HTTP.length).split('?')[0];
        const metodo = (init?.method ?? 'GET').toUpperCase();
        let corpo: Record<string, unknown> = {};
        try { corpo = init?.body ? JSON.parse(String(init.body)) : {}; } catch { /* sem corpo */ }
        const json = (o: unknown, status = 200) =>
            new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

        switch (caminho) {
            case '/api/version':
            case '/api/identity':
                return json({ app: 'aguia-audio-recorder', version: VERSAO });
            case '/api/status':
                return json(this.estado());
            case '/api/config':
                if (metodo === 'POST') { escrever('aguia.motorweb.config.v1', corpo); return json({ success: true }); }
                return json(ler('aguia.motorweb.config.v1', { eula_accepted: false }));
            case '/api/settings':
                if (metodo === 'POST') {
                    escrever('aguia.motorweb.definicoes.v1', corpo);
                    if (typeof corpo.enableSpectrum === 'boolean') this.espectro = corpo.enableSpectrum;
                    this.lerFormato(corpo);
                    return json({ success: true });
                }
                return json(ler<Record<string, unknown>>('aguia.motorweb.definicoes.v1', {}));
            case '/api/recordings':
                return json(await this.listarGravacoes());
            case '/api/trial/status':
                return json(await this.teste());
            case '/api/trial/start': {
                const t = await this.teste(true);
                if (!t.started_now) return json({ started: false, trial_start: t.trial_start, reason: 'já iniciado' });
                return json({ started: true, trial_start: t.trial_start, days: t.trial_duration_days });
            }
            case '/api/premium/status': {
                const a = await this.assinatura();
                return json({ is_premium: !!a?.ativa, license: this.licenca(a) });
            }
            case '/api/pro/status': {
                const a = await this.assinatura();
                return json({ is_premium: !!a?.ativa, has_pro_access: this.temPro, trial: await this.teste() });
            }
            case '/api/premium/activate':
                try {
                    this.estadoAssinatura = await api<EstadoAssinatura>('/assinatura/ativar', {
                        metodo: 'POST', corpo: { chave: String(corpo.license_key ?? '') },
                    });
                    this.reporCortes();
                    return json({ success: this.estadoAssinatura.ativa });
                } catch (e) {
                    return json({ success: false, code: 'ERRO', error: (e as Error).message });
                }
            case '/api/premium/deactivate':
                try {
                    this.estadoAssinatura = await api<EstadoAssinatura>('/assinatura/desativar', { metodo: 'POST' });
                    return json({ success: true });
                } catch (e) {
                    return json({ success: false, error: (e as Error).message });
                }
            case '/api/shutdown':
                if (this.g) {
                    if (corpo.action === 'discard') await this.parar(true);
                    else await this.parar();
                }
                return json({ success: true });
            default:
                if (caminho.startsWith('/api/audio/')) {
                    const nome = decodeURIComponent(caminho.slice('/api/audio/'.length));
                    const r = await this.procurar(nome);
                    if (!r) return json({ error: 'File not found' }, 404);
                    return new Response(await r.h.getFile());
                }
                return json({});
        }
    }

    // ─── Gravação ─────────────────────────────────────────────────────────────
    private obterCodificador(): Worker {
        if (!this.codificador) {
            this.codificador = new Worker(new URL('./codificador.worker.ts', import.meta.url), { type: 'module' });
            this.codificador.onmessage = (e: MessageEvent<RespostaCodificador>) => void this.respostaCodificador(e.data);
        }
        return this.codificador;
    }
    private enviar(p: PedidoCodificador, transferir: Transferable[] = []) {
        this.obterCodificador().postMessage(p, transferir);
    }

    private async respostaCodificador(r: RespostaCodificador) {
        if (r.t === 'erro') {
            this.erro(r.mensagem);
            return;
        }
        if (r.t === 'fechado') {
            this.faixasSessao++;
            for (const f of [{ nome: r.nome, ficheiro: r.ficheiro }, ...r.outros]) {
                if (!f.ficheiro) continue;
                this.urls.set(f.nome, URL.createObjectURL(f.ficheiro));
                this.versoes.set(f.nome, `${f.ficheiro.size}:${f.ficheiro.lastModified}`);
            }
            this.emitir('track_saved', { filename: r.nome, duration: r.segundos, size: r.bytes, created: r.criado, format: r.nome.split('.').pop() });
            this.emitirEstado();
        }
    }

    /** Chamado no clique "Gravar": o pedido de partilha tem de acontecer já, antes de qualquer espera. */
    private iniciar() {
        if (this.g) return;
        const falhar = (msg: string) => {
            this.erro(msg);
            this.emitir('stopped', []);
        };
        if (!suportaPastas()) return falhar('Este browser não deixa gravar numa pasta. Use o Chrome ou o Edge no computador, ou instale o motor.');
        if (!this.pasta || !this.permissao) {
            // Sem mensagem de erro: a barra abre o assistente que explica e sugere a pasta.
            this.pedidoPasta++;
            this.mudou();
            this.emitir('stopped', []);
            return;
        }

        const md = navigator.mediaDevices;
        const pedirSistema = () =>
            md.getDisplayMedia({
                video: true,
                audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
                systemAudio: 'include',
            } as DisplayMediaStreamOptions);
        const pedirMic = () =>
            md.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });

        const fonte = this.fonte;
        const pedidos: Promise<MediaStream>[] =
            fonte === 'microphone' ? [pedirMic()] : fonte === 'mixed' ? [pedirSistema(), pedirMic()] : [pedirSistema()];

        void Promise.all(pedidos)
            .then((fluxos) => this.comecar(fluxos, fonte))
            .catch((e: Error) => {
                const cancelado = e?.name === 'NotAllowedError' || e?.name === 'AbortError';
                falhar(cancelado
                    ? 'A gravação não começou: a partilha foi cancelada ou não foi autorizada.'
                    : `Não foi possível captar o som: ${e?.message ?? e}`);
            });
    }

    private async comecar(fluxos: MediaStream[], fonte: Fonte) {
        const parar = () => fluxos.forEach((f) => f.getTracks().forEach((t) => t.stop()));
        // O vídeo da partilha não é usado.
        fluxos.forEach((f) => f.getVideoTracks().forEach((t) => t.stop()));
        const sistema = fonte === 'microphone' ? null : fluxos[0];
        const mic = fonte === 'microphone' ? fluxos[0] : fonte === 'mixed' ? fluxos[1] : null;
        if (sistema && sistema.getAudioTracks().length === 0) {
            parar();
            this.erro('A partilha não trouxe som. Na janela de partilha, escolha "Ecrã inteiro" ou um separador e ligue "Partilhar áudio do sistema".');
            this.emitir('stopped', []);
            return;
        }

        const dir = await this.dirDe(this.pastaAtiva, true);
        if (!dir) {
            parar();
            this.erro('A pasta de destino não está disponível. Escolha a pasta de novo.');
            this.emitir('stopped', []);
            return;
        }
        const ctx = new AudioContext({ sampleRate: TAXA });
        await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([CODIGO_WORKLET], { type: 'text/javascript' })));
        const entrada = ctx.createGain();
        entrada.gain.value = this.volumeEntrada;
        let ganhoSistema: GainNode | undefined;
        let ganhoMic: GainNode | undefined;
        if (sistema) {
            ganhoSistema = ctx.createGain();
            ctx.createMediaStreamSource(sistema).connect(ganhoSistema).connect(entrada);
        }
        if (mic) {
            ganhoMic = ctx.createGain();
            ctx.createMediaStreamSource(mic).connect(ganhoMic).connect(entrada);
        }
        const filtros = EQ_FREQ.map((f, i) => {
            const b = ctx.createBiquadFilter();
            b.type = 'peaking';
            b.frequency.value = Math.min(f, TAXA / 2 - 100);
            b.Q.value = 1.0;
            b.gain.value = this.eqLigado ? this.eqGanhos[i] : 0;
            return b;
        });
        let saida: AudioNode = entrada;
        filtros.forEach((b) => { saida = saida.connect(b); });
        const analisador = ctx.createAnalyser();
        analisador.fftSize = 8192;
        analisador.smoothingTimeConstant = 0.5;
        const no = new AudioWorkletNode(ctx, 'captura-aguia', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 2, channelCountMode: 'explicit' });
        const mudo = ctx.createGain();
        mudo.gain.value = 0;
        saida.connect(analisador);
        saida.connect(no).connect(mudo).connect(ctx.destination);

        const nomeDisp = (s: MediaStream | null) => s?.getAudioTracks()[0]?.label || '';
        this.g = {
            ctx, fluxos, no, analisador, entrada, filtros, ganhoSistema, ganhoMic,
            inicio: performance.now(), pausadoEm: null, pausaTotal: 0,
            faixa: null, dir, silencio: 0, anterior: null, opus: await this.opusOk, silencioContinuo: 0, somRetoma: 0, autoPausado: false,
            dispositivo: [nomeDisp(sistema), nomeDisp(mic)].filter(Boolean).join(' + ') || 'browser',
            cortes: new ContadorCortes(this.temPro),
        };
        this.faixasSessao = 0;
        this.aplicarMistura();
        no.port.onmessage = (e: MessageEvent<{ l: Float32Array; r: Float32Array }>) => this.bloco(e.data.l, e.data.r);
        // Se o utilizador parar a partilha pela barra do Chrome, termina a gravação.
        fluxos.forEach((f) => f.getAudioTracks().forEach((t) => t.addEventListener('ended', () => {
            if (this.g?.fluxos === fluxos) { this.emitir('stop_ack'); void this.parar(); }
        })));
        if (!this.autoSplit) this.abrirFaixa();
        this.emitirEstado();
        this.mudou();
    }

    private aplicarMistura() {
        const g = this.g;
        if (!g) return;
        if (g.ganhoSistema && g.ganhoMic) {
            g.ganhoSistema.gain.value = 2 * (1 - this.mixRatio);
            g.ganhoMic.gain.value = 2 * this.mixRatio * this.volumeMic;
        } else if (g.ganhoMic) {
            g.ganhoMic.gain.value = this.volumeMic;
        }
    }

    private abrirFaixa() {
        const g = this.g;
        if (!g || g.faixa) return;
        const id = this.proximoId++;
        g.faixa = { id, amostras: 0 };
        g.silencio = 0;
        this.enviar({ t: 'abrir', id, pasta: g.dir, saidas: this.saidasGravacao(), taxa: TAXA });
    }

    /** Ficheiros de cada faixa, como no motor: MP3, Opus ou os dois. Sem Pro ou sem Opus no browser: MP3. */
    private saidasGravacao(): PedidoSaida[] {
        const opus = this.formatoSaida !== 'mp3' && this.temPro && this.g?.opus;
        const base = nomeFaixa(0, 'x').replace(/\.x$/, '');
        const mp3: PedidoSaida = { nome: `${base}.mp3`, formato: 'mp3', kbps: this.temPro ? this.mp3Kbps : 128 };
        if (!opus) return [mp3];
        const o: PedidoSaida = { nome: `${base}.opus`, formato: 'opus', kbps: this.opusKbps };
        return this.formatoSaida === 'both' ? [mp3, o] : [o];
    }

    private fecharFaixa(minimo: number) {
        const g = this.g;
        if (!g?.faixa) return;
        const { id, amostras } = g.faixa;
        g.faixa = null;
        this.enviar({ t: 'fechar', id, descartar: amostras / TAXA < minimo });
    }

    private escreverBloco(l: Float32Array, r: Float32Array) {
        const g = this.g;
        if (!g?.faixa) return;
        g.faixa.amostras += l.length;
        const id = g.faixa.id;
        this.enviar({ t: 'pcm', id, l, r }, [l.buffer, r.buffer]);
    }

    private bloco(l: Float32Array, r: Float32Array) {
        const g = this.g;
        if (!g) return;
        const db = nivelDb(l, r);
        this.emitir('level', { db, bands: this.espectro ? this.bandas() : [] });
        const segs = l.length / TAXA;
        const silencio = db < this.limiarDb;
        // Smart Cut em gravação contínua: retoma sozinho depois de 2 s de som.
        if (g.pausadoEm && g.autoPausado) {
            g.somRetoma = silencio ? 0 : g.somRetoma + segs;
            if (g.somRetoma >= 2) {
                g.autoPausado = false;
                g.somRetoma = 0;
                g.silencioContinuo = 0;
                this.alternarPausa();
                this.emitirEstado();
            }
            return;
        }
        if (g.pausadoEm) return;
        if (this.autoPararSeg > 0 && this.pararPorSilencio(silencio, segs)) return;

        if (this.cortando) this.contarCortes(segs);
        if (this.cortando) {
            if (!g.faixa) {
                if (!silencio) {
                    this.abrirFaixa();
                    if (g.anterior) this.escreverBloco(g.anterior.l, g.anterior.r);
                    g.anterior = null;
                } else {
                    g.anterior = { l, r };
                    return;
                }
            }
            g.silencio = silencio ? g.silencio + segs : 0;
            this.escreverBloco(l, r);
            if (g.silencio >= this.silencioMin) this.fecharFaixa(this.faixaMin);
        } else {
            if (!g.faixa) {
                this.abrirFaixa();
                if (g.anterior) this.escreverBloco(g.anterior.l, g.anterior.r);
                g.anterior = null;
            }
            this.escreverBloco(l, r);
        }
    }

    /** Smart Cut (como o motor): corte automático pára a gravação; contínua fica em pausa até voltar o som. */
    private pararPorSilencio(silencio: boolean, segs: number): boolean {
        const g = this.g!;
        if (!silencio) { g.silencioContinuo = 0; return false; }
        g.silencioContinuo += segs;
        const limite = this.cortando ? this.autoPararSeg * 1.2 : this.autoPararSeg;
        this.emitir('silence_countdown', {
            seconds_left: Math.max(0, limite - g.silencioContinuo), total: limite,
            mode: this.cortando ? 'auto_split' : 'continuous',
        });
        if (g.silencioContinuo < limite) return false;
        if (this.cortando) {
            void this.parar();
        } else {
            g.autoPausado = true;
            g.somRetoma = 0;
            this.alternarPausa();
            this.emitirEstado();
        }
        return true;
    }

    private bandas(): number[] {
        const g = this.g!;
        const n = 24;
        const dados = new Float32Array(g.analisador.frequencyBinCount);
        g.analisador.getFloatFrequencyData(dados);
        const hzPorBin = TAXA / g.analisador.fftSize;
        const min = Math.log10(80);
        const max = Math.log10(16000);
        const mags: number[] = [];
        for (let i = 0; i < n; i++) {
            const t = i / (n - 1);
            const centro = Math.pow(10, min + t * (max - min));
            const bin = Math.min(dados.length - 1, Math.round(centro / hzPorBin));
            let soma = 0;
            let k = 0;
            for (let j = Math.max(0, bin - 2); j <= Math.min(dados.length - 1, bin + 2); j++) { soma += Math.pow(10, dados[j] / 20); k++; }
            mags.push((soma / k) * (0.5 + t));
        }
        const topo = Math.max(...mags) || 1;
        if (topo < 1e-5) return mags.map(() => 0);
        return mags.map((m) => Math.min(1, Math.pow(m / topo, 0.6)));
    }

    private alternarPausa() {
        const g = this.g;
        if (!g) return;
        if (g.pausadoEm) {
            g.pausaTotal += performance.now() - g.pausadoEm;
            g.pausadoEm = null;
        } else {
            g.pausadoEm = performance.now();
        }
    }

    private dividir() {
        const g = this.g;
        if (!g) return;
        this.fecharFaixa(0.5);
        if (!this.cortando) this.abrirFaixa();
    }

    async parar(descartar = false) {
        const g = this.g;
        if (!g) {
            this.emitir('stopped', []);
            return;
        }
        this.g = null;
        window.clearTimeout(g.temporizador);
        g.no.port.onmessage = null;
        if (g.faixa) {
            const { id, amostras } = g.faixa;
            this.enviar({ t: 'fechar', id, descartar: descartar || amostras / TAXA < 0.5 });
        }
        g.fluxos.forEach((f) => f.getTracks().forEach((t) => t.stop()));
        try { await g.ctx.close(); } catch { /* ignorar */ }
        // Esperar que o Worker termine de escrever antes de listar.
        await new Promise<void>((ok) => {
            const w = this.obterCodificador();
            const id = this.proximoId++;
            const fim = (e: MessageEvent<RespostaCodificador>) => {
                if (e.data.id === id) { w.removeEventListener('message', fim); ok(); }
            };
            w.addEventListener('message', fim);
            this.enviar({ t: 'ping', id });
        });
        this.emitir('level', { db: -60, bands: [] });
        this.emitir('stopped', []);
        this.emitirEstado();
        this.mudou();
    }

    // ─── Descodificar e gravar ficheiros inteiros (conversão, importação, edição) ──
    private async descodificar(f: Blob): Promise<{ l: Float32Array; r: Float32Array }> {
        const ctx = new OfflineAudioContext(2, 1, TAXA);
        const audio = await ctx.decodeAudioData(await f.arrayBuffer());
        const l = audio.getChannelData(0);
        return { l, r: audio.numberOfChannels > 1 ? audio.getChannelData(1) : l };
    }

    private codificarFicheiro(dir: FileSystemDirectoryHandle, nome: string, formato: 'mp3' | 'wav' | 'opus', l0: Float32Array, r0: Float32Array, kbps?: number): Promise<void> {
        const id = this.proximoId++;
        const pronto = new Promise<void>((ok, falha) => {
            const w = this.obterCodificador();
            const fim = (e: MessageEvent<RespostaCodificador>) => {
                if (e.data.id !== id) return;
                w.removeEventListener('message', fim);
                if (e.data.t === 'erro') falha(new Error(e.data.mensagem)); else ok();
            };
            w.addEventListener('message', fim);
        });
        this.enviar({ t: 'abrir', id, pasta: dir, saidas: [{ nome, formato, kbps: kbps ?? (formato === 'opus' ? this.opusKbps : this.mp3Kbps) }], taxa: TAXA });
        const passo = TAXA * 5;
        for (let i = 0; i < l0.length; i += passo) {
            const l = l0.slice(i, i + passo);
            const r = r0.slice(i, i + passo);
            this.enviar({ t: 'pcm', id, l, r }, [l.buffer, r.buffer]);
        }
        this.enviar({ t: 'fechar', id, descartar: false });
        return pronto;
    }

    private async existe(dir: FileSystemDirectoryHandle, nome: string): Promise<boolean> {
        try { await dir.getFileHandle(nome); return true; } catch { return false; }
    }

    private async nomeLivre(dir: FileSystemDirectoryHandle, base: string, ext: string): Promise<string> {
        let nome = `${base}${ext}`;
        for (let n = 2; await this.existe(dir, nome); n++) nome = `${base}_${n}${ext}`;
        return nome;
    }

    /** Copia (ou converte para MP3) um ficheiro de áudio de outra pasta para a pasta ativa. */
    async importar(f: File, pastaDestino: string): Promise<string> {
        if (!this.pasta) throw new Error('escolha primeiro a pasta de gravações (barra de cima)');
        if (!this.permissao) throw new Error('autorize a pasta de gravações (barra de cima)');
        const dir = await this.dirDe(pastaDestino, true);
        if (!dir) throw new Error('a pasta de destino não está disponível');
        const ext = (f.name.match(/\.[^.]+$/)?.[0] ?? '').toLowerCase();
        const base = f.name.replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]/g, '_').trim() || 'importado';
        let nome: string;
        if (ext === '.mp3' || ext === '.wav' || ext === '.opus') {
            nome = await this.nomeLivre(dir, base, ext);
            const w = await (await dir.getFileHandle(nome, { create: true })).createWritable();
            await f.stream().pipeTo(w);
        } else {
            let audio: { l: Float32Array; r: Float32Array };
            try {
                audio = await this.descodificar(f);
            } catch {
                throw new Error('o browser não consegue ler este formato; use MP3, WAV, M4A, OGG ou FLAC');
            }
            nome = await this.nomeLivre(dir, base, '.mp3');
            await this.codificarFicheiro(dir, nome, 'mp3', audio.l, audio.r);
        }
        this.emitir('folders', await this.listarPastas());
        this.emitir('recordings', await this.listarGravacoes());
        return nome;
    }

    /** Mover uma faixa para outra pasta (copia e apaga a original; _2, _3... se o nome já existir). */
    private async mover(nome: string, de: string, para: string): Promise<{ success: boolean; filename?: string; error?: string }> {
        try {
            const origem = await this.dirDe(de);
            const destino = await this.dirDe(para);
            if (!origem || !destino || !nome || nome.includes('/') || !(await this.existe(origem, nome))) {
                return { success: false, error: 'pasta ou faixa nao encontrada' };
            }
            if (await origem.isSameEntry(destino)) return { success: true, filename: nome };
            const ext = (nome.match(/\.[^.]+$/)?.[0] ?? '');
            const novo = await this.nomeLivre(destino, nome.slice(0, nome.length - ext.length), ext);
            const f = await (await origem.getFileHandle(nome)).getFile();
            const w = await (await destino.getFileHandle(novo, { create: true })).createWritable();
            await f.stream().pipeTo(w);
            await origem.removeEntry(nome);
            return { success: true, filename: novo };
        } catch (e) {
            return { success: false, error: (e as Error).message };
        }
    }

    /** Cópia mais leve de uma faixa (MP3 ou Opus com menos kbps), com o sufixo _reduzido. */
    private async comprimir(d: Record<string, unknown>) {
        const pastaNome = !d.folder || d.folder === 'main' ? 'main' : String(d.folder);
        const res: Record<string, unknown> = { success: false, folder: pastaNome, outputs: [] as string[], original_deleted: false };
        const nome = String(d.filename ?? '');
        try {
            const formato = d.format === 'opus' ? 'opus' : 'mp3';
            const kbps = Math.round(Number(d.kbps));
            const validos = formato === 'opus' ? [16, 24, 32, 48, 64, 96, 128] : [32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192];
            if (!validos.includes(kbps)) throw new Error('qualidade invalida');
            if (formato === 'opus' && !this.temPro) throw new Error('Opus é uma funcionalidade Pro');
            if (formato === 'opus' && !(await this.opusOk)) throw new Error('este browser não grava Opus; escolha MP3');
            const dir = await this.dirDe(pastaNome);
            if (!dir || !nome || !(await this.existe(dir, nome))) throw new Error('faixa nao encontrada');
            const { l, r } = await this.descodificar(await (await dir.getFileHandle(nome)).getFile());
            const saida = await this.nomeLivre(dir, `${nome.replace(/\.[^.]+$/, '')}_reduzido`, `.${formato}`);
            try {
                await this.codificarFicheiro(dir, saida, formato, l, r, kbps);
            } catch (e) {
                try { await dir.removeEntry(saida); } catch { /* ignorar */ }
                throw new Error(`falha ao gravar a nova faixa: ${(e as Error).message}`);
            }
            res.outputs = [saida];
            res.success = true;
            if (d.delete_original) {
                try { await dir.removeEntry(nome); res.original_deleted = true; } catch { /* fica a original */ }
            }
        } catch (e) {
            res.error = (e as Error).message;
        }
        this.emitir('edit_track_done', res);
        this.emitir('recordings', await this.listarGravacoes());
        this.emitir('folders', await this.listarPastas());
    }

    /** Cortar ou dividir uma faixa (as mesmas operações e nomes do motor). */
    private async editar(d: Record<string, unknown>) {
        const pastaNome = !d.folder || d.folder === 'main' ? 'main' : String(d.folder);
        const res: Record<string, unknown> = { success: false, folder: pastaNome, outputs: [] as string[], original_deleted: false };
        const nome = String(d.filename ?? '');
        try {
            const dir = await this.dirDe(pastaNome);
            if (!dir || !nome || !(await this.existe(dir, nome))) throw new Error('faixa nao encontrada');
            const ext = (nome.match(/\.[^.]+$/)?.[0] ?? '').toLowerCase();
            const base = nome.replace(/\.[^.]+$/, '');
            // Mantém o formato da faixa (como o motor); Opus só se o browser o souber gravar.
            const formato: 'mp3' | 'wav' | 'opus' = ext === '.wav' ? 'wav' : ext === '.opus' && (await this.opusOk) ? 'opus' : 'mp3';
            const extSaida = `.${formato}`;
            const { l, r } = await this.descodificar(await (await dir.getFileHandle(nome)).getFile());
            const dur = l.length / TAXA;
            const a = Number(d.at);
            const b = d.end === undefined || d.end === null ? null : Number(d.end);
            if (!Number.isFinite(a) || (b !== null && !Number.isFinite(b))) throw new Error('tempos invalidos');

            const MIN = 0.5, EPS = 0.05;
            type Seg = [number, number | null];
            let planos: [string, Seg[]][] | null = null;
            const op = String(d.op ?? '');
            if (op === 'trim_start' && EPS <= a && dur - a >= MIN) planos = [['_corte', [[a, null]]]];
            else if (op === 'trim_end' && a >= MIN && a <= dur - EPS) planos = [['_corte', [[0, a]]]];
            else if (op === 'cut_middle' && b !== null && 0 <= a && a < b && b <= dur) {
                const segs: Seg[] = [];
                if (a > EPS) segs.push([0, a]);
                if (dur - b > EPS) segs.push([b, null]);
                if (segs.length && a + Math.max(0, dur - b) >= MIN) planos = [['_corte', segs]];
            } else if (op === 'split' && a >= MIN && dur - a >= MIN) planos = [['_parte1', [[0, a]]], ['_parte2', [[a, null]]]];
            if (!planos) throw new Error('selecao invalida');

            const juntar = (canal: Float32Array, segs: Seg[]) => {
                const partes = segs.map(([i, f]) => canal.subarray(Math.round(i * TAXA), f === null ? canal.length : Math.round(f * TAXA)));
                const out = new Float32Array(partes.reduce((t, p) => t + p.length, 0));
                let o = 0;
                for (const p of partes) { out.set(p, o); o += p.length; }
                return out;
            };
            const criados: string[] = [];
            try {
                for (const [sufixo, segs] of planos) {
                    const saida = await this.nomeLivre(dir, base + sufixo, extSaida);
                    await this.codificarFicheiro(dir, saida, formato, juntar(l, segs), juntar(r, segs));
                    criados.push(saida);
                }
            } catch (e) {
                for (const c of criados) { try { await dir.removeEntry(c); } catch { /* ignorar */ } }
                throw new Error(`falha ao gravar a nova faixa: ${(e as Error).message}`);
            }
            res.outputs = criados;
            res.success = true;
            if (d.delete_original) {
                try { await dir.removeEntry(nome); res.original_deleted = true; } catch { /* fica a original */ }
            }
        } catch (e) {
            res.error = (e as Error).message;
        }
        this.emitir('edit_track_done', res);
        this.emitir('recordings', await this.listarGravacoes());
        this.emitir('folders', await this.listarPastas());
    }

    // ─── Conversão de gravações antigas (.webm) ─────────────────────────────────
    async converterWebm(formato: 'mp3' | 'wav', progresso: (feitos: number, total: number) => void): Promise<number> {
        if (!this.pasta || !this.permissao) throw new Error('Autorize primeiro a pasta.');
        const lista: { dir: FileSystemDirectoryHandle; h: FileSystemFileHandle }[] = [];
        const varrer = async (dir: FileSystemDirectoryHandle) => {
            for await (const e of (dir as unknown as { values(): AsyncIterable<FileSystemHandle> }).values()) {
                if (e.kind === 'file' && /\.webm$/i.test(e.name)) lista.push({ dir, h: e as FileSystemFileHandle });
                if (e.kind === 'directory' && dir === this.pasta) await varrer(e as FileSystemDirectoryHandle);
            }
        };
        await varrer(this.pasta);
        let feitos = 0;
        progresso(0, lista.length);
        for (const { dir, h } of lista) {
            const { l, r } = await this.descodificar(await h.getFile());
            await this.codificarFicheiro(dir, h.name.replace(/\.webm$/i, `.${formato}`), formato, l, r);
            feitos++;
            progresso(feitos, lista.length);
        }
        this.emitir('recordings', await this.listarGravacoes());
        return feitos;
    }
}

// ─── WebSocket "falso" que fala com o motor do browser ──────────────────────
export class SocketMotor extends EventTarget {
    static readonly CONNECTING = 0;
    static readonly OPEN = 1;
    static readonly CLOSING = 2;
    static readonly CLOSED = 3;
    readonly CONNECTING = 0;
    readonly OPEN = 1;
    readonly CLOSING = 2;
    readonly CLOSED = 3;
    readyState = 0;
    url: string;
    protocol = '';
    binaryType: BinaryType = 'blob';
    onopen: ((e: Event) => void) | null = null;
    onmessage: ((e: MessageEvent) => void) | null = null;
    onclose: ((e: CloseEvent) => void) | null = null;
    onerror: ((e: Event) => void) | null = null;

    constructor(url: string, private motor: MotorNavegador) {
        super();
        this.url = url;
        setTimeout(() => {
            if (this.readyState !== 0) return;
            this.readyState = 1;
            const e = new Event('open');
            this.onopen?.(e);
            this.dispatchEvent(e);
            this.motor.ligar(this);
        }, 0);
    }

    receber(m: Msg) {
        if (this.readyState !== 1) return;
        const e = new MessageEvent('message', { data: JSON.stringify(m) });
        // Entregar fora da pilha atual, como uma mensagem de rede.
        queueMicrotask(() => {
            if (this.readyState !== 1) return;
            this.onmessage?.(e);
            this.dispatchEvent(e);
        });
    }

    send(texto: string) {
        if (this.readyState !== 1) throw new DOMException('O socket não está aberto', 'InvalidStateError');
        let d: Record<string, unknown>;
        try { d = JSON.parse(texto); } catch { return; }
        // Chamado de forma síncrona: o clique do utilizador ainda conta para pedir a partilha.
        void this.motor.ordem(d);
    }

    close() {
        if (this.readyState >= 2) return;
        this.readyState = 3;
        this.motor.desligar(this);
        const e = new CloseEvent('close', { code: 1000, wasClean: true });
        this.onclose?.(e);
        this.dispatchEvent(e);
    }
}

let instalado: MotorNavegador | null = null;

/** Substitui WebSocket e fetch para 127.0.0.1:8000 pelo motor do browser. */
export function instalarMotorNavegador(): MotorNavegador {
    if (instalado) return instalado;
    const motor = new MotorNavegador();
    const WsReal = window.WebSocket;
    const fetchReal = window.fetch.bind(window);

    function WebSocketComMotor(this: unknown, url: string | URL, protocolos?: string | string[]) {
        const u = String(url);
        if (u.startsWith(BASE_WS)) return new SocketMotor(u, motor);
        return new WsReal(u, protocolos);
    }
    Object.assign(WebSocketComMotor, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
    WebSocketComMotor.prototype = WsReal.prototype;
    (window as unknown as { WebSocket: unknown }).WebSocket = WebSocketComMotor;

    window.fetch = (entrada: RequestInfo | URL, init?: RequestInit) => {
        const u = typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
        if (u.startsWith(BASE_HTTP)) return motor.http(u, init);
        return fetchReal(entrada, init);
    };
    (window as unknown as { __aguiaUrlAudio?: (n: string) => string | undefined }).__aguiaUrlAudio = (n) => motor.urlAudio(n);
    (window as unknown as { __aguiaImportar?: (f: File, pasta: string) => Promise<string> }).__aguiaImportar = (f, pasta) =>
        motor.importar(f, pasta);
    instalado = motor;
    return motor;
}
