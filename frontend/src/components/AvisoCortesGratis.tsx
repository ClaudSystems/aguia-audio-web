import React from 'react';
import { Crown, Scissors, X } from 'lucide-react';

interface AvisoCortesGratisProps {
    fim: boolean;
    texto: string;
    botao: string;
    fecharLabel: string;
    onOpenPremium: () => void;
    onFechar: () => void;
}

/** Convite ao Pro quando os 45 minutos de cortes grátis estão a acabar ou acabaram. Nunca faz som: ficava gravado. */
export const AvisoCortesGratis: React.FC<AvisoCortesGratisProps> = ({ fim, texto, botao, fecharLabel, onOpenPremium, onFechar }) => (
    <div
        id="aviso-cortes-gratis"
        role="status"
        className={`rounded-xl p-3 sm:p-4 text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center gap-3 shadow-lg border text-amber-100 ${
            fim ? 'bg-amber-950/70 border-amber-500/60' : 'bg-slate-900/80 border-amber-500/30'
        }`}
    >
        <div className="flex items-start gap-2.5 flex-1">
            <Scissors className="w-5 h-5 text-amber-400 shrink-0" />
            <span className="leading-relaxed">{texto}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
            <button
                onClick={onOpenPremium}
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-400 hover:to-yellow-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
                <Crown className="w-3.5 h-3.5" />
                {botao}
            </button>
            <button onClick={onFechar} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer" aria-label={fecharLabel}>
                <X className="w-4 h-4" />
            </button>
        </div>
    </div>
);
