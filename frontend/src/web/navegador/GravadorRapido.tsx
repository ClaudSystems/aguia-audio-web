/**
 * "Gravar já, sem instalar": gravador que corre só no browser.
 * As faixas vão diretamente para uma pasta do PC escolhida pelo utilizador.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Estado, Fonte, GravadorNavegador, OPCOES_PADRAO, Opcoes } from './gravador';
import { escolherPasta, Faixa, listarFaixas, pastaGuardada, temPermissao, urlDaFaixa } from './pasta';

const PREFS = 'aguia.navegador.opcoes.v1';

function lerOpcoes(): Opcoes {
    try {
        return { ...OPCOES_PADRAO, ...JSON.parse(localStorage.getItem(PREFS) || '{}') };
    } catch {
        return OPCOES_PADRAO;
    }
}

const botao = 'rounded-lg px-4 py-2 font-medium disabled:opacity-40';
const primario = `${botao} bg-emerald-600 hover:bg-emerald-500 text-white`;
const secundario = `${botao} border border-slate-700 hover:bg-slate-900 text-slate-200`;
const perigo = `${botao} bg-red-600 hover:bg-red-500 text-white`;

const TEXTO_ESTADO: Record<Estado, string> = {
    parado: 'Parado',
    'a-espera-de-som': 'À espera de som…',
    'a-gravar': 'A gravar',
    'em-pausa': 'Em pausa',
};

const tamanho = (b: number) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`);
const tempo = (ms: number) => {
    const s = Math.floor(ms / 1000);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export default function GravadorRapido({ instalarMotor }: { instalarMotor: () => void }) {
    const [pasta, setPasta] = useState<FileSystemDirectoryHandle | null>(null);
    const [permissao, setPermissao] = useState(false);
    const [opcoes, setOpcoes] = useState<Opcoes>(lerOpcoes);
    const [estado, setEstado] = useState<Estado>('parado');
    const [nivel, setNivel] = useState(-120);
    const [faixas, setFaixas] = useState<Faixa[]>([]);
    const [erro, setErro] = useState('');
    const [aTocar, setATocar] = useState<{ nome: string; url: string } | null>(null);
    const [inicio, setInicio] = useState(0);
    const [agora, setAgora] = useState(0);
    const gravador = useRef<GravadorNavegador | null>(null);

    useEffect(() => {
        try { localStorage.setItem(PREFS, JSON.stringify(opcoes)); } catch { /* ignorar */ }
    }, [opcoes]);

    const atualizarLista = useCallback(async (p: FileSystemDirectoryHandle | null = pasta) => {
        if (p && (await temPermissao(p))) setFaixas(await listarFaixas(p));
    }, [pasta]);

    useEffect(() => {
        pastaGuardada().then(async (p) => {
            if (!p) return;
            setPasta(p);
            const ok = await temPermissao(p);
            setPermissao(ok);
            if (ok) setFaixas(await listarFaixas(p));
        });
    }, []);

    useEffect(() => {
        if (estado === 'parado') return;
        const t = setInterval(() => setAgora(Date.now()), 500);
        return () => clearInterval(t);
    }, [estado]);

    // Sair da página a gravar: avisar, para não perder a faixa em curso.
    useEffect(() => {
        if (estado === 'parado') return;
        const aviso = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
        window.addEventListener('beforeunload', aviso);
        return () => window.removeEventListener('beforeunload', aviso);
    }, [estado]);

    async function escolher() {
        setErro('');
        try {
            const p = await escolherPasta();
            setPasta(p);
            setPermissao(true);
            setFaixas(await listarFaixas(p));
        } catch (e) {
            if ((e as Error).name !== 'AbortError') setErro((e as Error).message);
        }
    }

    async function autorizar() {
        if (!pasta) return;
        const ok = await temPermissao(pasta, true);
        setPermissao(ok);
        if (ok) setFaixas(await listarFaixas(pasta));
    }

    async function gravar() {
        if (!pasta) return;
        setErro('');
        const g = new GravadorNavegador(pasta, opcoes, {
            estado: (e) => {
                setEstado(e);
                if (e === 'parado') gravador.current = null;
            },
            nivel: setNivel,
            faixaGuardada: () => void atualizarLista(pasta),
            erro: setErro,
        });
        gravador.current = g;
        try {
            await g.iniciar();
            setInicio(Date.now());
            setAgora(Date.now());
        } catch (e) {
            gravador.current = null;
            await g.parar().catch(() => undefined);
            const err = e as Error;
            setErro(err.name === 'NotAllowedError' ? 'A partilha ou o microfone foram recusados.' : err.message);
        }
    }

    async function tocar(nome: string) {
        if (!pasta) return;
        if (aTocar) URL.revokeObjectURL(aTocar.url);
        setATocar({ nome, url: await urlDaFaixa(pasta, nome) });
    }

    const aGravar = estado !== 'parado';
    const percent = Math.max(0, Math.min(100, ((nivel + 60) / 60) * 100));
    const muda = (o: Partial<Opcoes>) => setOpcoes((atual) => ({ ...atual, ...o }));

    return (
        <div className="min-h-screen bg-[#070a12] text-slate-300 px-4 py-8">
            <div className="max-w-3xl mx-auto space-y-6">
                <header className="flex items-center gap-3">
                    <img src="/logo64.png" alt="" className="w-10 h-10" />
                    <div className="flex-1">
                        <div className="text-lg font-semibold text-slate-100">Águia, gravação no browser</div>
                        <div className="text-xs text-slate-500">Sem instalar nada. As faixas ficam na pasta que escolher.</div>
                    </div>
                    <button type="button" onClick={instalarMotor} className="text-xs underline text-slate-400">
                        Funções completas: instalar o motor
                    </button>
                </header>

                <section className="rounded-xl border border-slate-800 bg-slate-950/80 p-5 space-y-3">
                    <h2 className="font-semibold text-slate-100">1. Pasta das gravações</h2>
                    {pasta && permissao ? (
                        <div className="flex flex-wrap items-center gap-3 text-sm">
                            <span>Pasta: <b className="text-slate-100">{pasta.name}</b></span>
                            <button type="button" className={secundario} onClick={escolher} disabled={aGravar}>Mudar</button>
                        </div>
                    ) : pasta ? (
                        <div className="flex flex-wrap items-center gap-3 text-sm">
                            <span>O browser precisa da sua autorização para usar a pasta <b>{pasta.name}</b>.</span>
                            <button type="button" className={primario} onClick={autorizar}>Autorizar</button>
                            <button type="button" className={secundario} onClick={escolher}>Outra pasta</button>
                        </div>
                    ) : (
                        <div className="space-y-2 text-sm">
                            <p>Escolha a pasta onde as faixas vão ser guardadas (por exemplo, Música\Águia) e permita a escrita.</p>
                            <button type="button" className={primario} onClick={escolher}>Escolher pasta</button>
                        </div>
                    )}
                </section>

                <section className="rounded-xl border border-slate-800 bg-slate-950/80 p-5 space-y-4">
                    <h2 className="font-semibold text-slate-100">2. Gravar</h2>
                    <div className="grid sm:grid-cols-2 gap-4 text-sm">
                        <label className="space-y-1">
                            <span>Fonte</span>
                            <select className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2"
                                value={opcoes.fonte} disabled={aGravar}
                                onChange={(e) => muda({ fonte: e.target.value as Fonte })}>
                                <option value="sistema">Som do PC (o que está a tocar)</option>
                                <option value="microfone">Microfone</option>
                                <option value="misto">Som do PC + microfone</option>
                            </select>
                        </label>
                        <div className="space-y-1">
                            <label className="flex items-center gap-2">
                                <input type="checkbox" checked={opcoes.dividirPorSilencio} disabled={aGravar}
                                    onChange={(e) => muda({ dividirPorSilencio: e.target.checked })} />
                                Dividir em faixas nos silêncios
                            </label>
                            {opcoes.dividirPorSilencio && (
                                <div className="flex flex-wrap gap-3 text-xs text-slate-400">
                                    <label>Limiar
                                        <input type="number" className="ml-1 w-16 rounded bg-slate-900 border border-slate-700 px-1"
                                            value={opcoes.limiarDb} min={-80} max={-10} disabled={aGravar}
                                            onChange={(e) => muda({ limiarDb: Number(e.target.value) })} /> dB</label>
                                    <label>Silêncio
                                        <input type="number" className="ml-1 w-14 rounded bg-slate-900 border border-slate-700 px-1"
                                            value={opcoes.silencioMin} min={0.5} max={30} step={0.5} disabled={aGravar}
                                            onChange={(e) => muda({ silencioMin: Number(e.target.value) })} /> s</label>
                                    <label>Faixa mín.
                                        <input type="number" className="ml-1 w-14 rounded bg-slate-900 border border-slate-700 px-1"
                                            value={opcoes.faixaMin} min={1} max={600} disabled={aGravar}
                                            onChange={(e) => muda({ faixaMin: Number(e.target.value) })} /> s</label>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="space-y-1">
                        <div className="h-3 rounded bg-slate-800 overflow-hidden">
                            <div className={`h-full transition-[width] duration-75 ${nivel > -6 ? 'bg-red-500' : nivel > -18 ? 'bg-amber-400' : 'bg-emerald-500'}`}
                                style={{ width: `${percent}%` }} />
                        </div>
                        <div className="flex justify-between text-xs text-slate-500">
                            <span>{TEXTO_ESTADO[estado]}{aGravar ? ` · ${tempo(agora - inicio)}` : ''}</span>
                            <span>{nivel > -120 ? `${nivel.toFixed(0)} dB` : ''}</span>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {!aGravar && (
                            <button type="button" className={primario} onClick={gravar} disabled={!pasta || !permissao}>
                                ● Gravar
                            </button>
                        )}
                        {aGravar && estado !== 'em-pausa' && (
                            <button type="button" className={secundario} onClick={() => gravador.current?.pausar()}>Pausa</button>
                        )}
                        {estado === 'em-pausa' && (
                            <button type="button" className={secundario} onClick={() => gravador.current?.retomar()}>Retomar</button>
                        )}
                        {estado === 'a-gravar' && (
                            <button type="button" className={secundario} onClick={() => gravador.current?.dividirAgora()}>Nova faixa</button>
                        )}
                        {aGravar && (
                            <button type="button" className={perigo} onClick={() => void gravador.current?.parar()}>■ Parar</button>
                        )}
                    </div>
                    {opcoes.fonte !== 'microfone' && !aGravar && (
                        <p className="text-xs text-slate-500">
                            Ao carregar em Gravar, o browser pede para partilhar o ecrã: escolha <b>Ecrã inteiro</b> e
                            marque <b>Partilhar também o áudio do sistema</b>. Só o som é gravado. Mantenha este separador
                            aberto enquanto grava.
                        </p>
                    )}
                    {erro && <p role="alert" className="text-sm text-red-400">{erro}</p>}
                </section>

                <section className="rounded-xl border border-slate-800 bg-slate-950/80 p-5 space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="font-semibold text-slate-100">Faixas na pasta</h2>
                        <button type="button" className="text-xs underline text-slate-400" onClick={() => void atualizarLista()}>Atualizar</button>
                    </div>
                    {aTocar && (
                        <div className="space-y-1">
                            <div className="text-xs text-slate-400">{aTocar.nome}</div>
                            <audio controls autoPlay src={aTocar.url} className="w-full" />
                        </div>
                    )}
                    {faixas.length === 0 ? (
                        <p className="text-sm text-slate-500">Ainda não há faixas nesta pasta.</p>
                    ) : (
                        <ul className="divide-y divide-slate-800 text-sm">
                            {faixas.map((f) => (
                                <li key={f.nome} className="flex items-center gap-3 py-2">
                                    <button type="button" className="text-emerald-400" onClick={() => void tocar(f.nome)} aria-label={`Ouvir ${f.nome}`}>▶</button>
                                    <span className="flex-1 truncate">{f.nome}</span>
                                    <span className="text-xs text-slate-500">{tamanho(f.tamanho)}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                <p className="text-xs text-slate-500">
                    No browser não há EQ, harmonização de volume, MP3, gravação agendada nem gravação com o browser
                    fechado. Para isso, <button type="button" className="underline" onClick={instalarMotor}>instale o motor</button>.
                </p>
            </div>
        </div>
    );
}
