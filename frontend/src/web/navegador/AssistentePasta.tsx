import React, { useState } from 'react';
import type { MotorNavegador } from './motorNavegador';
import { PASTA_SUGERIDA } from './pasta';

// Assistente da pasta de gravações no modo "sem instalar".
// O browser não deixa um site escrever no disco sem o utilizador escolher a pasta,
// por isso a app sugere uma (Música › Águia Gravações), cria-a sozinha e explica cada clique.
export const AssistentePasta: React.FC<{ motor: MotorNavegador; fechar: () => void }> = ({ motor, fechar }) => {
    const [erro, setErro] = useState<string | null>(null);
    const [aGuardar, setAGuardar] = useState(false);
    const soAutorizar = !!motor.pasta && !motor.permissao;

    async function correr(acao: () => Promise<void>) {
        setErro(null);
        setAGuardar(true);
        try {
            await acao();
            if (motor.permissao) fechar();
            else setErro('O browser não deu permissão para escrever na pasta. Clique de novo e escolha "Permitir" ou "Editar ficheiros".');
        } catch (e) {
            // Fechar o seletor sem escolher não é um erro.
            if ((e as Error).name !== 'AbortError') {
                setErro('Não foi possível usar essa pasta. Tente escolher ou criar outra pasta dentro dela (botão "Nova pasta" na janela).');
            }
        } finally {
            setAGuardar(false);
        }
    }

    const botao = 'w-full px-4 py-2.5 rounded-lg font-semibold cursor-pointer disabled:opacity-50';
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={fechar}>
            <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-6 text-sm text-slate-300"
                onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="assistente-pasta-titulo">
                {soAutorizar ? (
                    <>
                        <h2 id="assistente-pasta-titulo" className="text-lg font-bold text-white mb-2">Autorizar a pasta de gravações</h2>
                        <p className="mb-4">
                            As suas gravações vão para <strong className="text-slate-100">{motor.pasta!.name}</strong>. Por segurança, o browser
                            pede de novo autorização para escrever nesta pasta.
                        </p>
                        <ol className="list-decimal pl-5 space-y-1 mb-5 text-slate-400">
                            <li>Clique em <strong className="text-slate-200">Autorizar</strong>.</li>
                            <li>Na pergunta do browser, escolha <strong className="text-slate-200">"Permitir em todas as visitas"</strong> (ou "Permitir"), para não ter de autorizar sempre.</li>
                        </ol>
                        <button type="button" disabled={aGuardar} onClick={() => correr(() => motor.autorizarPasta())}
                            className={`${botao} bg-emerald-600 hover:bg-emerald-500 text-white`}>
                            Autorizar
                        </button>
                        <button type="button" disabled={aGuardar} onClick={() => correr(() => motor.escolherPasta(false))}
                            className="mt-3 w-full text-center underline text-slate-400 hover:text-slate-200">
                            Usar outra pasta
                        </button>
                    </>
                ) : (
                    <>
                        <h2 id="assistente-pasta-titulo" className="text-lg font-bold text-white mb-2">Onde guardar as gravações?</h2>
                        <p className="mb-3">
                            As gravações ficam no seu computador. Sugerimos a pasta{' '}
                            <strong className="text-slate-100">Música › {PASTA_SUGERIDA}</strong>, que a app cria sozinha.
                        </p>
                        <ol className="list-decimal pl-5 space-y-1 mb-5 text-slate-400">
                            <li>Clique em <strong className="text-slate-200">Usar a pasta sugerida</strong>. Abre-se uma janela já na pasta Música.</li>
                            <li>Nessa janela, clique em <strong className="text-slate-200">Selecionar pasta</strong>.</li>
                            <li>Quando o browser perguntar, clique em <strong className="text-slate-200">"Editar ficheiros"</strong> ou <strong className="text-slate-200">"Permitir"</strong>.</li>
                        </ol>
                        <button type="button" disabled={aGuardar} onClick={() => correr(() => motor.escolherPasta(true))}
                            className={`${botao} bg-emerald-600 hover:bg-emerald-500 text-white`}>
                            Usar a pasta sugerida
                        </button>
                        <button type="button" disabled={aGuardar} onClick={() => correr(() => motor.escolherPasta(false))}
                            className={`${botao} mt-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700`}>
                            Escolher outra pasta
                        </button>
                        <p className="mt-3 text-xs text-slate-500">
                            Em "Escolher outra pasta", as gravações vão diretamente para a pasta que escolher. Pode mudar a pasta mais tarde na barra de cima.
                        </p>
                    </>
                )}
                {erro && <p className="mt-4 text-amber-300">{erro}</p>}
                <button type="button" onClick={fechar} className="mt-4 w-full text-center text-xs text-slate-500 hover:text-slate-300">
                    Agora não
                </button>
            </div>
        </div>
    );
};
