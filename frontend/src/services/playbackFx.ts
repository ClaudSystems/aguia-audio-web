/**
 * Circuito de audio da reprodução (Web Audio):
 *   <audio> -> 10 filtros peaking (EQ) -> GainNode (harmonizacao) -> saida
 * Singleton de modulo: partilhado por useAudioEngine (cria o <audio>)
 * e usePlaybackEq (controla as bandas). Sem dependencias de React.
 */

export const PB_FREQUENCIES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const PB_Q = 1.0;
const MAX_TRACK_GAIN_DB = 12;

type Chain = {
    source: MediaElementAudioSourceNode;
    filters: BiquadFilterNode[];
    gain: GainNode;
    splitter: ChannelSplitterNode;
    anL: AnalyserNode;
    anR: AnalyserNode;
    anMix: AnalyserNode;
};

let ctx: AudioContext | null = null;
let chain: Chain | null = null;
let attachedEl: HTMLAudioElement | null = null;

const state = {
    eqEnabled: false,
    eqGains: new Array(PB_FREQUENCIES.length).fill(0) as number[],
    trackGainDb: 0,
    trackGainEnabled: true,
};

function dbToLinear(db: number): number {
    return Math.pow(10, db / 20);
}

function applyState(): void {
    if (!chain || !ctx) return;
    chain.filters.forEach((f, i) => {
        const g = state.eqEnabled ? state.eqGains[i] : 0;
        f.gain.setTargetAtTime(g, ctx!.currentTime, 0.015);
    });
    const db = state.trackGainEnabled
        ? Math.max(-MAX_TRACK_GAIN_DB, Math.min(MAX_TRACK_GAIN_DB, state.trackGainDb))
        : 0;
    chain.gain.gain.setTargetAtTime(dbToLinear(db), ctx.currentTime, 0.015);
}

/** Liga um <audio> ao circuito. Deve ser chamado antes de play(). */
export function attach(audio: HTMLAudioElement): boolean {
    try {
        const Ctor = window.AudioContext || (window as any).webkitAudioContext;
        if (!Ctor) return false;
        if (!ctx) ctx = new Ctor();
        detach();
        audio.crossOrigin = 'anonymous'; // servidor devolve CORS *
        const source = ctx.createMediaElementSource(audio);
        const filters = PB_FREQUENCIES.map((freq) => {
            const f = ctx!.createBiquadFilter();
            f.type = 'peaking';
            f.frequency.value = freq;
            f.Q.value = PB_Q;
            f.gain.value = 0;
            return f;
        });
        const gain = ctx.createGain();
        source.connect(filters[0]);
        for (let i = 0; i < filters.length - 1; i++) filters[i].connect(filters[i + 1]);
        filters[filters.length - 1].connect(gain);
        gain.connect(ctx.destination);
        // Medicao (apos EQ e ganho): L/R separados + mistura para o espectro
        const splitter = ctx.createChannelSplitter(2);
        const anL = ctx.createAnalyser();
        const anR = ctx.createAnalyser();
        const anMix = ctx.createAnalyser();
        anL.fftSize = 1024;
        anR.fftSize = 1024;
        anMix.fftSize = 2048;
        anMix.smoothingTimeConstant = 0.7;
        anMix.minDecibels = -90;
        anMix.maxDecibels = -20;
        gain.connect(splitter);
        splitter.connect(anL, 0);
        splitter.connect(anR, 1);
        gain.connect(anMix);
        chain = { source, filters, gain, splitter, anL, anR, anMix };
        attachedEl = audio;
        applyState();
        return true;
    } catch (e) {
        console.warn('[playbackFx] attach falhou, reproducao sem efeitos:', e);
        chain = null;
        attachedEl = null;
        return false;
    }
}

export function detach(): void {
    if (chain) {
        try { chain.source.disconnect(); } catch { /* ja desligado */ }
        chain.filters.forEach((f) => { try { f.disconnect(); } catch { /* idem */ } });
        try { chain.gain.disconnect(); } catch { /* idem */ }
        try { chain.splitter.disconnect(); } catch { /* idem */ }
    }
    chain = null;
    attachedEl = null;
}

/** Os browsers suspendem o contexto ate haver gesto do utilizador. */
export function resume(): void {
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function setEqEnabled(enabled: boolean): void {
    state.eqEnabled = enabled;
    applyState();
}

export function setEqGains(gains: number[]): void {
    if (gains.length !== PB_FREQUENCIES.length) return;
    state.eqGains = gains.map((g) => Math.max(-12, Math.min(12, g)));
    applyState();
}

export function setTrackGainDb(db: number): void {
    state.trackGainDb = Number.isFinite(db) ? db : 0;
    applyState();
}

export function setTrackGainEnabled(enabled: boolean): void {
    state.trackGainEnabled = enabled;
    applyState();
}

export function isAttached(el?: HTMLAudioElement | null): boolean {
    return !!chain && (!el || attachedEl === el);
}

// ─── Telemetria da reprodução (para o VU de precisão) ─────────────
const SPECTRUM_BANDS = 24;
const bufL = new Float32Array(1024);
const bufR = new Float32Array(1024);
let freqBuf: Uint8Array | null = null;

function levelDb(an: AnalyserNode, buf: Float32Array): { rms: number; peak: number } {
    an.getFloatTimeDomainData(buf as any);
    let sum = 0;
    let peak = 0;
    for (let i = 0; i < buf.length; i++) {
        const v = buf[i];
        sum += v * v;
        const a = Math.abs(v);
        if (a > peak) peak = a;
    }
    const rms = Math.sqrt(sum / buf.length);
    const toDb = (x: number) => (x > 1e-6 ? 20 * Math.log10(x) : -80);
    return { rms: toDb(rms), peak: toDb(peak) };
}

export interface PlaybackTelemetry {
    db: number;
    peakDb: number;
    leftDb: number;
    rightDb: number;
    isSilence: boolean;
    silenceProgress: number;
    isClipping: boolean;
    bands: number[];
}

/** Le os niveis atuais (RMS por canal, pico, 24 bandas). null se nao ligado. */
export function readTelemetry(): PlaybackTelemetry | null {
    if (!chain || !ctx) return null;
    const l = levelDb(chain.anL, bufL);
    const r = levelDb(chain.anR, bufR);
    const peakDb = Math.max(l.peak, r.peak);

    const an = chain.anMix;
    if (!freqBuf || freqBuf.length !== an.frequencyBinCount) freqBuf = new Uint8Array(an.frequencyBinCount);
    an.getByteFrequencyData(freqBuf as any);
    const nyquist = ctx.sampleRate / 2;
    const binHz = nyquist / an.frequencyBinCount;
    const lo = Math.log10(80);
    const hi = Math.log10(16000);
    const bands: number[] = [];
    for (let b = 0; b < SPECTRUM_BANDS; b++) {
        const f0 = Math.pow(10, lo + ((b - 0.5) / (SPECTRUM_BANDS - 1)) * (hi - lo));
        const f1 = Math.pow(10, lo + ((b + 0.5) / (SPECTRUM_BANDS - 1)) * (hi - lo));
        const i0 = Math.max(0, Math.floor(f0 / binHz));
        const i1 = Math.min(freqBuf.length - 1, Math.max(i0, Math.ceil(f1 / binHz)));
        let acc = 0;
        for (let i = i0; i <= i1; i++) acc += freqBuf[i];
        bands.push(acc / (i1 - i0 + 1) / 255);
    }
    return {
        db: Math.max(l.rms, r.rms),
        peakDb,
        leftDb: l.rms,
        rightDb: r.rms,
        isSilence: Math.max(l.rms, r.rms) < -60,
        silenceProgress: 0,
        isClipping: peakDb >= -0.1,
        bands,
    };
}
