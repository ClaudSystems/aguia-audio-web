import React from 'react';
import { Crown, Lock, Sparkles } from 'lucide-react';

interface EqLockedCardProps {
    title: string;
    unlockLabel: string;
    buyLabel: string;
    onOpenPremium: () => void;
}

export const EqLockedCard: React.FC<EqLockedCardProps> = ({
                                                              title,
                                                              unlockLabel,
                                                              buyLabel,
                                                              onOpenPremium,
                                                          }) => {
    return (
        <div className="bg-slate-900/80 border border-amber-500/30 rounded-2xl p-4 shadow-lg space-y-3 relative overflow-hidden">
            {/* Glow decorativo */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl pointer-events-none -mr-10 -mt-10" />

            {/* Header */}
            <div className="flex items-center gap-2 relative">
                <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400">
                    <Lock className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-xs font-bold text-amber-300 tracking-wide uppercase font-mono">
                    {title}
                </h3>
                <Crown className="w-3.5 h-3.5 text-amber-400 ml-auto" />
            </div>

            {/* Mensagem */}
            <div className="flex items-start gap-2 relative">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <p className="text-[11px] text-slate-400 leading-relaxed">
                    {unlockLabel}
                </p>
            </div>

            {/* Botão */}
            <button
                onClick={onOpenPremium}
                className="w-full py-2 px-4 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-400 hover:to-yellow-500 text-white text-xs font-bold cursor-pointer transition-all shadow-lg shadow-amber-500/20 relative"
            >
                👑 {buyLabel}
            </button>
        </div>
    );
};