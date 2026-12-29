/**
 * Portão do site: antes da consola de gravação (o mesmo App do desktop),
 *   1. pede login (conta no servidor recorder.kwanga.cc);
 *   2. confirma que o motor de gravação está a correr neste PC (127.0.0.1:8000);
 *      se não estiver, mostra como o instalar e volta a verificar sozinho.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import App from '../App';
import { api, Conta } from './api';
import { INSTALADOR_URL, motorVersao } from './motor';
import { Privacidade, Termos } from './Legal';
import { BarraNavegador } from './navegador/BarraNavegador';
import { instalarMotorNavegador } from './navegador/motorNavegador';
import { suportaPastas } from './navegador/pasta';

const suportaGravacao = (): boolean =>
    typeof AudioWorkletNode !== 'undefined' && typeof navigator.mediaDevices?.getDisplayMedia === 'function';

// `apresentacao`: ecrã de entrada, com a apresentação do Águia (index.html, #sobre) logo abaixo.
const Moldura: React.FC<{ children: React.ReactNode; apresentacao?: boolean }> = ({ children, apresentacao }) => (
    <div className={`${apresentacao ? 'min-h-[85vh]' : 'min-h-screen'} bg-[#070a12] text-slate-300 flex items-center justify-center px-4 py-10`}>
        <div className="w-full max-w-md space-y-6">
            <div className="flex items-center gap-3">
                <img src="/logo64.png" alt="" className="w-12 h-12" />
                <div>
                    <div className="text-xl font-semibold text-slate-100">Águia Audio Recorder</div>
                    <div className="text-xs text-slate-500">O áudio nunca sai do seu computador.</div>
                </div>
            </div>
            {children}
            {apresentacao && (
                <a className="block text-sm underline text-emerald-400" href="#sobre">O que é o Águia e o que faz</a>
            )}
            <div className="text-xs text-slate-500">
                <a className="underline" href="/privacidade">Privacidade</a> ·{' '}
                <a className="underline" href="/termos">Termos</a>
            </div>
        </div>
    </div>
);

const campo =
    'w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-slate-100 focus:outline-none focus:border-emerald-500';
const botao =
    'w-full rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-2 font-medium text-white';

// ─── Recuperação de conta ──────────────────────────────────────────────────
const EsqueciSenha: React.FC<{ emailInicial: string; voltar: () => void }> = ({ emailInicial, voltar }) => {
    const [email, setEmail] = useState(emailInicial);
    const [mensagem, setMensagem] = useState('');
    const [erro, setErro] = useState('');
    const [aEnviar, setAEnviar] = useState(false);

    async function enviar(e: React.FormEvent) {
        e.preventDefault();
        setErro('');
        setAEnviar(true);
        try {
            const r = await api<{ mensagem: string }>('/auth/recuperar', { metodo: 'POST', corpo: { email } });
            setMensagem(r.mensagem);
        } catch (err) {
            setErro((err as Error).message);
        } finally {
            setAEnviar(false);
        }
    }

    return (
        <form onSubmit={enviar} className="space-y-4 rounded-xl border border-slate-800 bg-slate-950/80 p-6">
            <h2 className="text-lg font-semibold text-slate-100">Esqueci a senha</h2>
            {mensagem ? (
                <>
                    <p className="text-sm text-emerald-300">{mensagem}</p>
                    <p className="text-sm text-slate-400">
                        O link é válido durante 1 hora. Se não o encontrar, veja também a pasta de spam.
                    </p>
                </>
            ) : (
                <>
                    <p className="text-sm text-slate-400">
                        Escreva o e-mail da sua conta. Enviamos um link para criar uma nova senha.
                    </p>
                    <label className="block space-y-1 text-sm">
                        <span>E-mail</span>
                        <input className={campo} type="email" required autoComplete="email"
                            value={email} onChange={(e) => setEmail(e.target.value)} />
                    </label>
                    {erro && <p role="alert" className="text-sm text-red-400">{erro}</p>}
                    <button type="submit" className={botao} disabled={aEnviar}>Enviar link</button>
                </>
            )}
            <button type="button" className="text-sm underline text-emerald-400" onClick={voltar}>
                Voltar a entrar
            </button>
        </form>
    );
};

const NovaSenha: React.FC<{ token: string; aoEntrar: (c: Conta) => void }> = ({ token, aoEntrar }) => {
    const [senha, setSenha] = useState('');
    const [repetir, setRepetir] = useState('');
    const [erro, setErro] = useState('');
    const [aEnviar, setAEnviar] = useState(false);

    async function enviar(e: React.FormEvent) {
        e.preventDefault();
        setErro('');
        if (senha !== repetir) {
            setErro('As duas senhas não são iguais.');
            return;
        }
        setAEnviar(true);
        try {
            const conta = await api<Conta>('/auth/nova-senha', { metodo: 'POST', corpo: { token, senha } });
            window.history.replaceState(null, '', '/');
            aoEntrar(conta);
        } catch (err) {
            setErro((err as Error).message);
        } finally {
            setAEnviar(false);
        }
    }

    return (
        <form onSubmit={enviar} className="space-y-4 rounded-xl border border-slate-800 bg-slate-950/80 p-6">
            <h2 className="text-lg font-semibold text-slate-100">Nova senha</h2>
            <label className="block space-y-1 text-sm">
                <span>Nova senha (pelo menos 8 caracteres)</span>
                <input className={campo} type="password" required minLength={8} autoComplete="new-password"
                    value={senha} onChange={(e) => setSenha(e.target.value)} />
            </label>
            <label className="block space-y-1 text-sm">
                <span>Repetir a nova senha</span>
                <input className={campo} type="password" required minLength={8} autoComplete="new-password"
                    value={repetir} onChange={(e) => setRepetir(e.target.value)} />
            </label>
            {erro && <p role="alert" className="text-sm text-red-400">{erro}</p>}
            <button type="submit" className={botao} disabled={aEnviar}>Guardar e entrar</button>
            <p className="text-xs text-slate-500">
                Ao guardar, as sessões abertas noutros computadores terminam.
            </p>
        </form>
    );
};

// ─── Confirmação do e-mail ─────────────────────────────────────────────────
const Confirmar: React.FC<{ token: string; continuar: (c: Conta | null) => void }> = ({ token, continuar }) => {
    const [estado, setEstado] = useState<{ ok: boolean; texto: string; conta?: Conta } | null>(null);
    useEffect(() => {
        api<Conta>('/auth/confirmar', { metodo: 'POST', corpo: { token } })
            .then((c) => setEstado({ ok: true, texto: `O e-mail ${c.email} está confirmado. A sua conta está ativa.`, conta: c }))
            .catch((e: Error) => setEstado({ ok: false, texto: e.message }));
    }, [token]);
    return (
        <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-950/80 p-6">
            <h2 className="text-lg font-semibold text-slate-100">Confirmar e-mail</h2>
            {!estado && <p className="text-sm">A confirmar…</p>}
            {estado && <p className={`text-sm ${estado.ok ? 'text-emerald-300' : 'text-red-400'}`}>{estado.texto}</p>}
            {estado && (
                <button type="button" className={botao} onClick={() => continuar(estado.conta ?? null)}>
                    {estado.ok ? 'Entrar no Águia' : 'Continuar'}
                </button>
            )}
        </div>
    );
};

const EMAIL_POR_CONFIRMAR = 'Confirme o seu e-mail antes de entrar';

// Botão "Continuar com Google" (Google Identity Services). Só aparece com o Client ID configurado.
declare global {
    interface Window {
        google?: {
            accounts: {
                id: {
                    initialize: (o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: string }) => void;
                    renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
                };
            };
        };
    }
}

let gisPromessa: Promise<void> | null = null;
function carregarGoogle(): Promise<void> {
    gisPromessa ??= new Promise((ok, falha) => {
        const s = document.createElement('script');
        s.src = 'https://accounts.google.com/gsi/client';
        s.async = true;
        s.onload = () => ok();
        s.onerror = () => { gisPromessa = null; falha(new Error('Não foi possível carregar o Google.')); };
        document.head.appendChild(s);
    });
    return gisPromessa;
}

const BotaoGoogle: React.FC<{ aceitoTermos: boolean; registar: boolean; aoEntrar: (c: Conta) => void; aoErro: (m: string) => void }> = ({
    aceitoTermos, registar, aoEntrar, aoErro,
}) => {
    const [clientId, setClientId] = useState('');
    const caixa = React.useRef<HTMLDivElement>(null);
    const termos = React.useRef(aceitoTermos);
    termos.current = aceitoTermos;

    useEffect(() => {
        api<{ google_client_id: string }>('/auth/config').then((c) => setClientId(c.google_client_id)).catch(() => undefined);
    }, []);

    useEffect(() => {
        if (!clientId || !caixa.current) return;
        let vivo = true;
        carregarGoogle().then(() => {
            if (!vivo || !caixa.current || !window.google) return;
            window.google.accounts.id.initialize({
                client_id: clientId,
                callback: ({ credential }) => {
                    api<Conta>('/auth/google', { metodo: 'POST', corpo: { credencial: credential, aceito_termos: termos.current } })
                        .then(aoEntrar)
                        .catch((e: Error) => aoErro(e.message));
                },
            });
            window.google.accounts.id.renderButton(caixa.current, {
                theme: 'filled_black', size: 'large', width: 320, locale: 'pt',
                text: registar ? 'signup_with' : 'continue_with',
            });
        }).catch(() => { if (vivo) setClientId(''); }); // sem Google (bloqueado/sem rede): só e-mail e senha
        return () => { vivo = false; };
    }, [clientId, registar, aoEntrar, aoErro]);

    if (!clientId) return null;
    return (
        <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="h-px flex-1 bg-slate-800" />ou<span className="h-px flex-1 bg-slate-800" />
            </div>
            <div ref={caixa} className="flex justify-center min-h-[44px]" />
            {registar && !aceitoTermos ? (
                <p className="text-xs text-slate-500 text-center">Para criar conta com o Google, aceite primeiro os Termos acima.</p>
            ) : !registar && (
                <p className="text-xs text-slate-500 text-center">
                    Ao continuar com o Google aceita os <a className="underline" href="/termos">Termos de Uso</a> e a{' '}
                    <a className="underline" href="/privacidade">Política de Privacidade</a>.
                </p>
            )}
        </div>
    );
};

const Entrada: React.FC<{ aoEntrar: (c: Conta) => void }> = ({ aoEntrar }) => {
    const [esqueci, setEsqueci] = useState(false);
    const [registar, setRegistar] = useState(false);
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [termos, setTermos] = useState(false);
    const [erro, setErro] = useState('');
    const [aEnviar, setAEnviar] = useState(false);
    // Depois do registo, ou ao entrar com o e-mail por confirmar: mostrar "veja o seu e-mail".
    const [porConfirmar, setPorConfirmar] = useState<{ email: string; novo: boolean } | null>(null);
    const [reenvio, setReenvio] = useState('');

    async function enviar(e: React.FormEvent) {
        e.preventDefault();
        setErro('');
        setAEnviar(true);
        try {
            if (registar) {
                const r = await api<{ email: string }>('/auth/registar', {
                    metodo: 'POST',
                    corpo: { email, senha, aceito_termos: termos },
                });
                setPorConfirmar({ email: r.email, novo: true });
            } else {
                aoEntrar(await api<Conta>('/auth/entrar', { metodo: 'POST', corpo: { email, senha } }));
            }
        } catch (err) {
            const m = (err as Error).message;
            if (m.startsWith(EMAIL_POR_CONFIRMAR)) setPorConfirmar({ email, novo: false });
            else setErro(m);
        } finally {
            setAEnviar(false);
        }
    }

    async function reenviar() {
        if (!porConfirmar) return;
        try {
            const r = await api<{ mensagem: string }>('/auth/reenviar-confirmacao', {
                metodo: 'POST', corpo: { email: porConfirmar.email },
            });
            setReenvio(r.mensagem);
        } catch (err) {
            setReenvio((err as Error).message);
        }
    }

    if (esqueci) return <EsqueciSenha emailInicial={email} voltar={() => setEsqueci(false)} />;

    if (porConfirmar) {
        return (
            <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-950/80 p-6">
                <h2 className="text-lg font-semibold text-slate-100">Confirme o seu e-mail</h2>
                <p className="text-sm">
                    {porConfirmar.novo ? 'A conta foi criada. ' : 'A sua conta ainda não está confirmada. '}
                    Enviámos um link para <b className="text-slate-100">{porConfirmar.email}</b>. Abra-o para ativar a
                    conta: entra logo a seguir, sem escrever a senha.
                </p>
                <p className="text-xs text-slate-500">O link é válido 7 dias. Se não o encontrar, veja a pasta de spam.</p>
                {reenvio ? <p className="text-sm text-emerald-300">{reenvio}</p> : (
                    <button type="button" onClick={reenviar}
                        className="w-full rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-900">
                        Reenviar o link
                    </button>
                )}
                <button type="button" className="text-sm underline text-emerald-400"
                    onClick={() => { setPorConfirmar(null); setReenvio(''); setRegistar(false); setSenha(''); }}>
                    Voltar a entrar
                </button>
            </div>
        );
    }

    return (
        <form onSubmit={enviar} className="space-y-4 rounded-xl border border-slate-800 bg-slate-950/80 p-6">
            <h2 className="text-lg font-semibold text-slate-100">{registar ? 'Criar conta' : 'Entrar'}</h2>
            <label className="block space-y-1 text-sm">
                <span>E-mail</span>
                <input className={campo} type="email" required autoComplete="email"
                    value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label className="block space-y-1 text-sm">
                <span>Senha</span>
                <input className={campo} type="password" required minLength={registar ? 8 : 1}
                    autoComplete={registar ? 'new-password' : 'current-password'}
                    value={senha} onChange={(e) => setSenha(e.target.value)} />
            </label>
            {!registar && (
                <button type="button" className="text-sm underline text-slate-400 hover:text-slate-200 -mt-2"
                    onClick={() => { setEsqueci(true); setErro(''); }}>
                    Esqueci a senha
                </button>
            )}
            {registar && (
                <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" className="mt-1" checked={termos}
                        onChange={(e) => setTermos(e.target.checked)} />
                    <span>
                        Aceito os <a className="underline" href="/termos">Termos de Uso</a> e a{' '}
                        <a className="underline" href="/privacidade">Política de Privacidade</a>
                    </span>
                </label>
            )}
            {erro && <p role="alert" className="text-sm text-red-400">{erro}</p>}
            <button type="submit" className={botao} disabled={aEnviar || (registar && !termos)}>
                {registar ? 'Criar conta' : 'Entrar'}
            </button>
            <BotaoGoogle aceitoTermos={!registar || termos} registar={registar} aoEntrar={aoEntrar} aoErro={setErro} />
            <p className="text-sm text-slate-400">
                {registar ? 'Já tem conta? ' : 'Ainda não tem conta? '}
                <button type="button" className="underline text-emerald-400"
                    onClick={() => { setRegistar(!registar); setErro(''); }}>
                    {registar ? 'Entrar' : 'Criar conta'}
                </button>
            </p>
        </form>
    );
};

const Passo: React.FC<{ titulo: string; children: React.ReactNode }> = ({ titulo, children }) => (
    <div className="space-y-1">
        <div className="font-medium text-slate-200">{titulo}</div>
        <div className="text-slate-400">{children}</div>
    </div>
);

// Enquanto o instalador não for assinado, o browser e o Windows avisam.
// Estes passos explicam como continuar com segurança.
const AjudaInstalacao: React.FC = () => (
    <details className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
        <summary className="cursor-pointer font-medium text-amber-300">
            O browser ou o Windows mostraram um aviso? Veja como continuar
        </summary>
        <div className="mt-3 space-y-3">
            <p className="text-slate-400">
                Os avisos aparecem porque o instalador do Águia é novo e ainda não tem assinatura
                digital. O ficheiro vem do repositório oficial do Águia no GitHub e o instalador
                confirma a integridade do motor antes de o instalar.
            </p>
            <Passo titulo="1. O browser diz que o ficheiro não é transferido com frequência">
                <b>Chrome:</b> na lista de transferências, clique nos três pontos ao lado do
                ficheiro e escolha <b>Manter</b>. <b>Edge:</b> clique nos três pontos (…), depois
                em <b>Manter</b> e em <b>Mostrar mais</b> → <b>Manter mesmo assim</b>.
            </Passo>
            <Passo titulo='2. O Windows mostra "O Windows protegeu o computador"'>
                Clique em <b>Mais informações</b> e depois no botão <b>Executar mesmo assim</b>.
                Confirme que o nome da aplicação é <b>AguiaMotor-Setup.exe</b>.
            </Passo>
            <Passo titulo="3. O antivírus pergunta se pode abrir o ficheiro">
                Escolha permitir. Se o antivírus o tiver bloqueado, restaure o ficheiro a partir da
                quarentena ou adicione-o às exceções e abra-o de novo.
            </Passo>
            <Passo titulo="4. O browser pergunta se este site pode aceder à rede local">
                Escolha <b>Permitir</b>. É assim que esta página fala com o motor instalado no seu
                PC (endereço 127.0.0.1). Nada sai do seu computador.
            </Passo>
            <Passo titulo="5. Instalou mas a página não avança">
                Procure o ícone do Águia junto ao relógio do Windows. Se não estiver lá, abra
                <b> Aguia - Motor de gravacao</b> no menu Iniciar e clique em
                <b> Já instalei, verificar de novo</b>. Funciona no Chrome, Edge e Firefox, em Windows.
            </Passo>
        </div>
    </details>
);

const InstalarMotor: React.FC<{ aVerificar: boolean; verificar: () => void; sair: () => void }> = ({
    aVerificar, verificar, sair,
}) => (
    <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-950/80 p-6">
        <h2 className="text-lg font-semibold text-slate-100">Instalar o motor de gravação</h2>
        <p className="text-sm">
            Para gravar, o Águia precisa de um pequeno programa neste computador. É ele que capta e
            guarda o áudio; o site só o comanda.
        </p>
        <ol className="list-decimal pl-5 space-y-1 text-sm">
            <li>Descarregue o instalador e abra-o (fica na barra de transferências do browser).</li>
            <li>Não há perguntas: ele descarrega o motor, instala-o e arranca-o sozinho, em cerca de um minuto.</li>
            <li>Volte a esta página. Ela continua sozinha quando o motor arrancar.</li>
        </ol>
        <a className={`${botao} block text-center`} href={INSTALADOR_URL}>
            Descarregar o instalador
        </a>
        <p className="text-xs text-slate-500">
            Não precisa de permissões de administrador. O motor arranca com o Windows e fica no
            canto da barra de tarefas. Se já tem o Águia desktop instalado, basta abri-lo: o site
            também funciona com ele.
        </p>
        <AjudaInstalacao />
        <button type="button" onClick={verificar} disabled={aVerificar}
            className="w-full rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-900 disabled:opacity-50">
            {aVerificar ? 'A procurar o motor…' : 'Já instalei, verificar de novo'}
        </button>
        <button type="button" onClick={sair} className="text-xs underline text-slate-500">
            Terminar sessão
        </button>
    </div>
);

const ESCOLHA = 'aguia.modo.v1';
type Modo = 'navegador' | 'motor';
function lerModo(): Modo | null {
    try {
        const m = localStorage.getItem(ESCOLHA);
        return m === 'navegador' || m === 'motor' ? m : null;
    } catch {
        return null;
    }
}
function guardarModo(m: Modo) {
    try { localStorage.setItem(ESCOLHA, m); } catch { /* ignorar */ }
}

const EscolherModo: React.FC<{ escolher: (m: Modo) => void; sair: () => void }> = ({ escolher, sair }) => {
    const podeNavegador = suportaGravacao() && suportaPastas();
    return (
        <div className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-100">Como quer gravar?</h2>
            <button type="button" disabled={!podeNavegador} onClick={() => escolher('navegador')}
                className="w-full text-left rounded-xl border border-emerald-600/60 bg-emerald-600/10 p-4 hover:bg-emerald-600/20 disabled:opacity-50">
                <div className="font-semibold text-slate-100">Gravar já, sem instalar</div>
                <div className="text-sm text-slate-400 mt-1">
                    A mesma consola da app desktop, a correr no browser: grava o som do PC ou o microfone em MP3
                    numa pasta sua, dividido nos silêncios. Ideal para começar.
                </div>
                {!podeNavegador && (
                    <div className="text-xs text-amber-300 mt-2">Disponível no Chrome e no Edge, em computador.</div>
                )}
            </button>
            <button type="button" onClick={() => escolher('motor')}
                className="w-full text-left rounded-xl border border-slate-700 bg-slate-950/80 p-4 hover:bg-slate-900">
                <div className="font-semibold text-slate-100">Funções completas: instalar o motor</div>
                <div className="text-sm text-slate-400 mt-1">
                    Um pequeno programa no PC: EQ, harmonização de volume, cortar faixas, versão Pro, gravação com
                    o browser fechado e arranque com o Windows.
                </div>
            </button>
            <button type="button" onClick={sair} className="text-xs underline text-slate-500">Terminar sessão</button>
        </div>
    );
};

const BarraConta: React.FC<{ conta: Conta; sair: () => void }> = ({ conta, sair }) => (
    <div className="bg-slate-950 border-b border-slate-800/60 text-xs text-slate-400 px-4 py-1 flex justify-end gap-3">
        <span>{conta.email}</span>
        <button type="button" className="underline hover:text-slate-200" onClick={sair}>
            Terminar sessão
        </button>
    </div>
);

// Quem vem da loja para comprar: guardado 1 hora, para sobreviver à confirmação do e-mail.
const CHECKOUT_CHAVE = 'aguia.checkout.v1';
const CHECKOUT_MS = 60 * 60_000;

function lerCheckout(): { voltar: string } | null {
    const q = new URLSearchParams(window.location.search);
    const voltar = q.get('checkout') ? q.get('voltar') : null;
    try {
        if (voltar) {
            localStorage.setItem(CHECKOUT_CHAVE, JSON.stringify({ voltar, ate: Date.now() + CHECKOUT_MS }));
            return { voltar };
        }
        const g = JSON.parse(localStorage.getItem(CHECKOUT_CHAVE) ?? 'null');
        return g && typeof g.voltar === 'string' && g.ate > Date.now() ? { voltar: g.voltar } : null;
    } catch {
        return voltar ? { voltar } : null;
    }
}

function esquecerCheckout() {
    try { localStorage.removeItem(CHECKOUT_CHAVE); } catch { /* ignorar */ }
}

export default function Portao() {
    const [caminho, setCaminho] = useState(window.location.pathname);
    const [conta, setConta] = useState<Conta | null | undefined>(undefined);
    const [motor, setMotor] = useState<string | null | undefined>(undefined);
    const [aVerificar, setAVerificar] = useState(false);
    const [modo, setModo] = useState<Modo | null>(lerModo);
    const [checkout] = useState(lerCheckout);
    const [erroCheckout, setErroCheckout] = useState('');
    const checkoutPedido = useRef(false);
    const escolherModo = useCallback((m: Modo) => {
        guardarModo(m);
        // O modo browser substitui o acesso ao motor nesta página; para sair dele, recarregar.
        if (modo === 'navegador' && m !== 'navegador') window.location.reload();
        else setModo(m);
    }, [modo]);

    useEffect(() => {
        if (caminho === '/privacidade' || caminho === '/termos' || caminho === '/confirmar') return;
        api<Conta>('/auth/eu').then(setConta).catch(() => setConta(null));
    }, [caminho]);

    // Com sessão e vindo da loja: pede o código de uso único e volta à página de compra.
    useEffect(() => {
        if (!conta || !checkout || checkoutPedido.current) return;
        checkoutPedido.current = true;
        api<{ url: string }>('/assinatura/checkout/codigo', { metodo: 'POST', corpo: { voltar: checkout.voltar } })
            .then((r) => { esquecerCheckout(); window.location.assign(r.url); })
            .catch((err) => { esquecerCheckout(); setErroCheckout((err as Error).message); });
    }, [conta, checkout]);

    // A apresentação (index.html) só serve quem ainda não entrou e abriu a página inicial.
    const mostrarSobre = caminho === '/' && !conta && !checkout;
    useEffect(() => {
        const sobre = document.getElementById('sobre');
        if (sobre) sobre.hidden = !mostrarSobre;
    }, [mostrarSobre]);

    const verificar = useCallback(async () => {
        setAVerificar(true);
        setMotor(await motorVersao());
        setAVerificar(false);
    }, []);

    // Com sessão e no modo motor: procurar o motor; se faltar, tentar de novo a cada 3 s.
    // No modo browser não se chama 127.0.0.1 (evita o pedido de "rede local" sem motivo).
    useEffect(() => {
        if (!conta || modo !== 'motor') return;
        if (motor === undefined) { verificar(); return; }
        if (motor !== null) return;
        const t = setInterval(verificar, 3000);
        return () => clearInterval(t);
    }, [conta, modo, motor, verificar]);

    const sair = useCallback(async () => {
        await api('/auth/sair', { metodo: 'POST' }).catch(() => undefined);
        setConta(null);
        setMotor(undefined);
    }, []);

    if (caminho === '/privacidade') return <Privacidade />;
    if (caminho === '/termos') return <Termos />;

    if (caminho === '/confirmar') {
        const token = new URLSearchParams(window.location.search).get('token') ?? '';
        const continuar = (c: Conta | null) => {
            window.history.replaceState(null, '', '/');
            if (c) setConta(c);
            setCaminho('/');
        };
        return <Moldura><Confirmar token={token} continuar={continuar} /></Moldura>;
    }
    if (conta === undefined) return <Moldura><p className="text-sm">A carregar…</p></Moldura>;
    if (caminho === '/recuperar' && conta !== undefined) {
        const token = new URLSearchParams(window.location.search).get('token') ?? '';
        return <Moldura><NovaSenha token={token} aoEntrar={(c) => { setConta(c); setCaminho('/'); }} /></Moldura>;
    }
    if (conta === null) return <Moldura apresentacao={mostrarSobre}><Entrada aoEntrar={setConta} /></Moldura>;
    if (checkout && !erroCheckout) return <Moldura><p className="text-sm">A voltar à loja para pagar…</p></Moldura>;
    if (erroCheckout) {
        return (
            <Moldura>
                <p className="text-sm text-red-400">{erroCheckout}</p>
                <a className="text-sm underline text-emerald-400" href="/">Continuar para o Águia</a>
            </Moldura>
        );
    }
    if (modo === null) return <Moldura><EscolherModo escolher={escolherModo} sair={sair} /></Moldura>;
    if (modo === 'navegador') {
        const motorNavegador = instalarMotorNavegador();
        return (
            <>
                <BarraNavegador motor={motorNavegador} email={conta.email} sair={sair} instalarMotor={() => escolherModo('motor')} />
                <App />
            </>
        );
    }
    if (motor === undefined) return <Moldura><p className="text-sm">A procurar o motor de gravação…</p></Moldura>;
    if (motor === null) {
        return (
            <Moldura>
                <InstalarMotor aVerificar={aVerificar} verificar={verificar} sair={sair} />
                <button type="button" onClick={() => escolherModo('navegador')}
                    className="text-xs underline text-slate-500">
                    Prefiro gravar já, sem instalar
                </button>
            </Moldura>
        );
    }

    return (
        <>
            <BarraConta conta={conta} sair={sair} />
            <App />
        </>
    );
}
