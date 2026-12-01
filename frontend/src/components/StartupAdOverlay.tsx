import React from 'react';
import { X, Zap, Crown, Timer } from 'lucide-react';

interface StartupAdOverlayProps {
    countdown: number;
    onContinue: () => void;
    onSkip: () => void;
    onUpgrade: () => void;
}

export const StartupAdOverlay: React.FC<StartupAdOverlayProps> = ({
                                                                      countdown,
                                                                      onContinue,
                                                                      onSkip,
                                                                      onUpgrade,
                                                                  }) => {
    return (
        <div className="fixed inset-0 z-[100] bg-slate-950/95 backdrop-blur-xl flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
                {/* Header */}
                <div className="bg-gradient-to-r from-slate-900 to-slate-800 px-6 py-4 border-b border-slate-800">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center">
                                <span className="text-sm">🦅</span>
                            </div>
                            <span className="text-sm font-bold text-white">Águia Audio Recorder</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs font-mono text-slate-400 bg-slate-800/80 px-2 py-1 rounded-lg">
                            <Timer className="w-3.5 h-3.5 text-emerald-400" />
                            <span>{countdown}s</span>
                        </div>
                    </div>
                </div>

                {/* Content */}
                <div className="p-6 space-y-6">
                    {/* Anúncio Placeholder */}
                    <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-8 text-center">
                        <div className="text-4xl mb-3">📢</div>
                        <h3 className="text-lg font-bold text-white mb-2">
                            Suporte Gratuito
                        </h3>
                        <p className="text-sm text-slate-400 leading-relaxed">
                            Esta aplicação é gratuita graças à publicidade.
                            O anúncio abrirá numa nova janela.
                        </p>
                    </div>

                    {/* Countdown or Button */}
                    {countdown > 0 ? (
                        <div className="text-center">
                            <div className="inline-flex items-center gap-2 text-xs text-slate-400 bg-slate-800/60 px-4 py-2 rounded-full">
                                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                                A aplicação estará pronta em {countdown}s...
                            </div>
                        </div>
                    ) : (
                        <button
                            onClick={onContinue}
                            className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm shadow-lg shadow-emerald-500/30 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2"
                        >
                            Continuar para o Águia Recorder ➔
                        </button>
                    )}

                    {/* Emergency Skip */}
                    <button
                        onClick={onSkip}
                        className="w-full py-2 px-4 rounded-lg text-xs text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                    >
                        <Zap className="w-3.5 h-3.5 text-amber-400" />
                        Gravar Imediatamente (ignorar espera)
                    </button>

                    {/* Premium Upsell */}
                    <button
                        onClick={onUpgrade}
                        className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-amber-500/10 to-yellow-500/10 border border-amber-500/30 text-amber-300 hover:bg-amber-500/20 transition-all cursor-pointer flex items-center justify-center gap-2 text-xs font-semibold"
                    >
                        <Crown className="w-4 h-4" />
                        Aceda instantaneamente sem esperas com o Plano Pro
                    </button>
                </div>

                {/* Footer */}
                <div className="px-6 py-3 border-t border-slate-800 bg-slate-900/50">
                    <p className="text-[10px] text-slate-500 text-center">
                        Ao continuar, está a apoiar o desenvolvimento gratuito desta aplicação.
                    </p>
                </div>
            </div>
        </div>
    );
};