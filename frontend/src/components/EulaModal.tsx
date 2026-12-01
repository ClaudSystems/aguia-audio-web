import React, { useState } from 'react';
import { Shield, Check, X, Info, Eye, EyeOff } from 'lucide-react';

interface EulaModalProps {
    show: boolean;
    onAccept: (sendLogs: boolean) => void;
    onDecline: () => void;
    title: string;
    acceptLabel: string;
    declineLabel: string;
    // Texto do checkbox e link "Ler mais"
    sendLogsLabel: string;
    sendLogsHint: string;
    learnMoreLabel: string;
    // Modal "Ler mais"
    learnMoreTitle: string;
    learnMoreWhatWeSend: string;
    learnMoreWhatWeDontSend: string;
    learnMorePrivacy: string;
    closeLabel: string;
}

export const EulaModal: React.FC<EulaModalProps> = ({
                                                        show,
                                                        onAccept,
                                                        onDecline,
                                                        title,
                                                        acceptLabel,
                                                        declineLabel,
                                                        sendLogsLabel,
                                                        sendLogsHint,
                                                        learnMoreLabel,
                                                        learnMoreTitle,
                                                        learnMoreWhatWeSend,
                                                        learnMoreWhatWeDontSend,
                                                        learnMorePrivacy,
                                                        closeLabel,
                                                    }) => {
    const [sendLogs, setSendLogs] = useState<boolean>(true); // default: marcado
    const [showLearnMore, setShowLearnMore] = useState<boolean>(false);

    if (!show) return null;

    return (
        <>
            <div className="fixed inset-0 z-[200] bg-slate-950/95 backdrop-blur-xl flex items-center justify-center p-4">
                <div className="max-w-2xl w-full bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                    {/* Header */}
                    <div className="bg-gradient-to-r from-slate-900 to-slate-800 px-6 py-4 border-b border-slate-800 shrink-0">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center shrink-0">
                                <Shield className="w-5 h-5 text-white" />
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-white">{title}</h2>
                                <p className="text-xs text-slate-400">Termos de Serviço e Licença</p>
                            </div>
                        </div>
                    </div>

                    {/* Content */}
                    <div className="p-6 overflow-y-auto flex-1">
                        <div className="space-y-6 text-sm text-slate-300 leading-relaxed">
                            <div>
                                <h3 className="text-emerald-400 font-semibold text-base mb-2">
                                    1. Uso Legítimo
                                </h3>
                                <p>
                                    O utilizador declara que utilizará o software exclusivamente para gravar
                                    conteúdos dos quais é proprietário, ou para os quais possui autorização
                                    expressa do detentor dos direitos, ou sob as exceções de uso pessoal/educativo
                                    da legislação vigente.
                                </p>
                            </div>

                            <div>
                                <h3 className="text-emerald-400 font-semibold text-base mb-2">
                                    2. Processamento 100% Local
                                </h3>
                                <p>
                                    O software opera localmente no dispositivo do utilizador. Nenhuma gravação
                                    de áudio é enviada, armazenada ou monitorizada pela infraestrutura ou VPS
                                    do programador. Todo o processamento de áudio ocorre exclusivamente no
                                    seu computador.
                                </p>
                            </div>

                            <div>
                                <h3 className="text-emerald-400 font-semibold text-base mb-2">
                                    3. Isenção de Responsabilidade
                                </h3>
                                <p>
                                    O programador isenta-se de qualquer responsabilidade por utilizações
                                    indevidas ou violações de direitos de autor praticadas por terceiros
                                    através desta ferramenta. O utilizador é o único responsável pelo
                                    uso que faz do software.
                                </p>
                            </div>

                            <div>
                                <h3 className="text-emerald-400 font-semibold text-base mb-2">
                                    4. Direitos de Autor
                                </h3>
                                <p>
                                    Esta aplicação destina-se à gravação de áudio do sistema Windows para
                                    fins legítimos como reuniões, aulas, podcasts e notas de voz. O utilizador
                                    compromete-se a respeitar todos os direitos de autor e propriedade
                                    intelectual aplicáveis.
                                </p>
                            </div>

                            <div>
                                <h3 className="text-emerald-400 font-semibold text-base mb-2">
                                    5. Atualizações e Telemetria
                                </h3>
                                <p>
                                    A aplicação pode recolher dados anónimos de utilização (como tempo de
                                    gravação e número de faixas) e relatórios de erros para melhorar a
                                    experiência. Nenhum dado de áudio é recolhido ou enviado.
                                </p>
                            </div>

                            {/* NOVO: Secção 6 — Envio de Logs */}
                            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4">
                                <h3 className="text-emerald-400 font-semibold text-base mb-3">
                                    6. Envio de Logs Anónimos
                                </h3>

                                <label className="flex items-start gap-3 cursor-pointer group">
                                    <input
                                        type="checkbox"
                                        checked={sendLogs}
                                        onChange={(e) => setSendLogs(e.target.checked)}
                                        className="mt-0.5 w-4 h-4 accent-emerald-500 cursor-pointer shrink-0"
                                    />
                                    <div className="flex-1">
                                        <div className="text-sm font-semibold text-slate-200 group-hover:text-white transition-colors">
                                            {sendLogsLabel}
                                        </div>
                                        <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                                            {sendLogsHint}
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => setShowLearnMore(true)}
                                            className="mt-2 text-[11px] text-emerald-400 hover:text-emerald-300 font-semibold underline cursor-pointer flex items-center gap-1"
                                        >
                                            <Info className="w-3 h-3" />
                                            {learnMoreLabel}
                                        </button>
                                    </div>
                                </label>
                            </div>
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/50 shrink-0">
                        <div className="flex items-center justify-between gap-3">
                            <button
                                onClick={onDecline}
                                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition-all cursor-pointer flex items-center gap-2"
                            >
                                <X className="w-4 h-4" />
                                {declineLabel}
                            </button>
                            <button
                                onClick={() => onAccept(sendLogs)}
                                className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 shadow-lg shadow-emerald-500/30 active:scale-98 transition-all cursor-pointer flex items-center gap-2"
                            >
                                <Check className="w-4 h-4" />
                                {acceptLabel}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Modal "Ler mais" */}
            {showLearnMore && (
                <div className="fixed inset-0 z-[210] bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-4">
                    <div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
                        <div className="bg-gradient-to-r from-slate-900 to-slate-800 px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Info className="w-5 h-5 text-emerald-400" />
                                <h3 className="text-sm font-bold text-white">{learnMoreTitle}</h3>
                            </div>
                            <button
                                onClick={() => setShowLearnMore(false)}
                                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 text-xs text-slate-300 leading-relaxed max-h-[60vh] overflow-y-auto">
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <Eye className="w-4 h-4 text-emerald-400" />
                                    <h4 className="font-bold text-emerald-400 text-sm">
                                        {learnMoreWhatWeSend}
                                    </h4>
                                </div>
                                <ul className="space-y-1 ml-6 list-disc text-slate-400">
                                    <li>Versão da app</li>
                                    <li>Sistema operativo (Windows 10/11)</li>
                                    <li>Dispositivos de áudio detetados</li>
                                    <li>Erros técnicos (stack traces)</li>
                                    <li>Configurações não-pessoais</li>
                                </ul>
                            </div>

                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <EyeOff className="w-4 h-4 text-rose-400" />
                                    <h4 className="font-bold text-rose-400 text-sm">
                                        {learnMoreWhatWeDontSend}
                                    </h4>
                                </div>
                                <ul className="space-y-1 ml-6 list-disc text-slate-400">
                                    <li>As tuas gravações</li>
                                    <li>Nomes de ficheiros</li>
                                    <li>Caminhos do teu PC</li>
                                    <li>Dados pessoais</li>
                                    <li>Identificadores únicos (HWID é hashed)</li>
                                </ul>
                            </div>

                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <Shield className="w-4 h-4 text-cyan-400" />
                                    <h4 className="font-bold text-cyan-400 text-sm">
                                        {learnMorePrivacy}
                                    </h4>
                                </div>
                                <ul className="space-y-1 ml-6 list-disc text-slate-400">
                                    <li>Podes desativar a qualquer momento nas Configurações</li>
                                    <li>Os logs são apagados da VPS após 90 dias</li>
                                    <li>Não partilhamos dados com terceiros</li>
                                    <li>Cumprimos o GDPR (UE) e a Lei 3/2017 (Moçambique)</li>
                                </ul>
                            </div>
                        </div>

                        <div className="px-5 py-3 border-t border-slate-800 bg-slate-900/50 flex justify-end">
                            <button
                                onClick={() => setShowLearnMore(false)}
                                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer"
                            >
                                {closeLabel}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};