import React, { useState } from 'react';
import type { MotorNavegador } from './motorNavegador';
import { PASTA_SUGERIDA, suportaPastas } from './pasta';

// Assistente "Onde guardar as gravações?" do modo sem instalar.
// Aparece na primeira visita (ainda sem pasta) e quando se carrega em Gravar sem pasta ou sem permissão.
// Sugere Música › Águia Gravações: o utilizador só confirma no seletor e dá a permissão ao browser.
export const AssistentePasta: React.FC<{ motor: MotorNavegador }> = ({ motor }) => {
    const [ocupado, setOcupado] = useState(false);
    const [erro, setErro] = useState<string | null>(null);

    if (!motor.assistentePasta || !suportaPastas() || motor.gravando) return null;

    const reautorizar = !!motor.pasta && !motor.permissao;

    async function correr(acao: () => Promise<void>) {
        setErro(null);
        setOcupado(true);
        try {
            await acao();
            if (!motor.permissao) setErro('Sem a permissão do browser a app não consegue guardar as gravações. Tente de novo e carregue em "Editar ficheiros" (ou "Permitir").');
        } catch (e) {
            const nome = (e as DOMException)?.name;
            if (nome !== 'AbortError') setErro(`Não foi possível usar essa pasta (${(e as Error).message}). Escolha outra, por exemplo Documentos.`);
        } finally {
            setOcupado(false);
        }
    }

    const passo = 'flex gap-3 items-start';
    const numero = 'shrink-0 w-6 h-6 rounded-full bg-emerald-600/20 border border-emerald-500/50 text-emerald-300 text-xs font-bold flex items-center justify-center';
    const botao = 'px-4 py-2 rounded-lg font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-wait';

    return (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="assistente-pasta-titulo">
            <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-6 text-sm text-slate-300">
                {reautorizar ? (
                    <>
                        <h2 id="assistente-pasta-titulo" className="text-lg font-bold text-white mb-2">Autorizar a pasta das gravações</h2>
                        <p className="mb-4">
                            Por segurança, o browser pede de novo autorização para a app guardar na pasta{' '}
                            <strong className="text-slate-100">{motor.pasta?.name || 'escolhida'}</strong>.
                        </p>
                        <div className="space-y-3 mb-5">
                            <div className={passo}><span className={numero}>1</span><span>Carregue em <strong className="text-slate-100">Autorizar</strong>.</span></div>
                            <div className={passo}>
                                <span className={numero}>2</span>
                                <span>
                                    Na pergunta do browser, escolha <strong className="text-slate-100">Permitir em todas as visitas</strong> (se aparecer) ou{' '}
                                    <strong className="text-slate-100">Permitir</strong>. Assim não volta a perguntar.
                                </span>
                            </div>
                        </div>
                        {erro && <p className="mb-4 text-amber-300">{erro}</p>}
                        <div className="flex flex-wrap gap-2 justify-end">
                            <button type="button" className={`${botao} text-slate-400 hover:text-slate-200`} onClick={() => motor.fecharAssistentePasta()}>
                                Agora não
                            </button>
                            <button type="button" disabled={ocupado} className={`${botao} border border-slate-600 hover:border-slate-400 text-slate-200`}
                                onClick={() => correr(() => motor.escolherPasta(false))}>
                                Usar outra pasta
                            </button>
                            <button type="button" disabled={ocupado} className={`${botao} bg-emerald-600 hover:bg-emerald-500 text-white`}
                                onClick={() => correr(() => motor.autorizarPasta())}>
                                Autorizar
                            </button>
                        </div>
                    </>
                ) : (
                    <>
                        <h2 id="assistente-pasta-titulo" className="text-lg font-bold text-white mb-2">Onde guardar as gravações?</h2>
                        <p className="mb-4">
                            Sem instalar nada, a app guarda as músicas numa pasta do seu computador. Sugerimos esta:
                        </p>
                        <div className="mb-5 rounded-xl border border-emerald-600/50 bg-emerald-600/10 px-4 py-3 flex items-center gap-3">
                            <span className="text-2xl" aria-hidden>📁</span>
                            <span>
                                <span className="block text-slate-100 font-semibold">Música › {PASTA_SUGERIDA}</span>
                                <span className="block text-xs text-emerald-300">Recomendado · a app cria a pasta por si</span>
                            </span>
                        </div>
                        <div className="space-y-3 mb-5">
                            <div className={passo}><span className={numero}>1</span><span>Carregue em <strong className="text-slate-100">Usar a pasta sugerida</strong>.</span></div>
                            <div className={passo}>
                                <span className={numero}>2</span>
                                <span>Abre-se a janela de pastas já na <strong className="text-slate-100">Música</strong>. Não mude nada: carregue só em <strong className="text-slate-100">Selecionar pasta</strong>.</span>
                            </div>
                            <div className={passo}>
                                <span className={numero}>3</span>
                                <span>O browser pergunta se o site pode guardar ficheiros: carregue em <strong className="text-slate-100">Editar ficheiros</strong> (ou <strong className="text-slate-100">Permitir</strong>).</span>
                            </div>
                        </div>
                        <p className="mb-4 text-xs text-slate-500">
                            Prefere outro sítio? Use "Escolher outra pasta" e as gravações ficam diretamente na pasta que escolher. Pode mudar mais tarde na barra de cima.
                        </p>
                        {erro && <p className="mb-4 text-amber-300">{erro}</p>}
                        <div className="flex flex-wrap gap-2 justify-end">
                            <button type="button" className={`${botao} text-slate-400 hover:text-slate-200`} onClick={() => motor.fecharAssistentePasta()}>
                                Agora não
                            </button>
                            <button type="button" disabled={ocupado} className={`${botao} border border-slate-600 hover:border-slate-400 text-slate-200`}
                                onClick={() => correr(() => motor.escolherPasta(false))}>
                                Escolher outra pasta
                            </button>
                            <button type="button" disabled={ocupado} autoFocus className={`${botao} bg-emerald-600 hover:bg-emerald-500 text-white`}
                                onClick={() => correr(() => motor.escolherPasta(true))}>
                                Usar a pasta sugerida
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};
