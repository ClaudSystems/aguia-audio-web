import React from 'react';
import { Power, Radio } from 'lucide-react';
import { Language } from '../types';
import { getTranslation } from '../i18n';

interface ShutdownOverlayProps {
    language: Language;
    mode: 'shutdown' | 'background';
}

export const ShutdownOverlay: React.FC<ShutdownOverlayProps> = ({ mode, language }) => {
    const isBackground = mode === 'background';

    return (
        <div className="fixed inset-0 z-[300] bg-slate-950 flex items-center justify-center animate-in fade-in duration-300">
            <div className="flex flex-col items-center gap-6 max-w-md px-6 text-center">
                {/* Ícone */}
                <div className="relative">
                    <div
                        className={`w-20 h-20 rounded-2xl flex items-center justify-center border ${
                            isBackground
                                ? 'bg-cyan-500/10 border-cyan-500/30'
                                : 'bg-rose-500/10 border-rose-500/30'
                        }`}
                    >
                        {isBackground ? (
                            <Radio className="w-10 h-10 text-cyan-400" />
                        ) : (
                            <Power className="w-10 h-10 text-rose-400" />
                        )}
                    </div>
                    <div
                        className={`absolute inset-0 rounded-2xl border-2 animate-ping ${
                            isBackground ? 'border-cyan-500/30' : 'border-rose-500/30'
                        }`}
                    />
                </div>

                {/* Mensagem */}
                <div className="space-y-2">
                    <h2
                        className={`text-lg font-bold tracking-wide font-mono uppercase ${
                            isBackground ? 'text-cyan-200' : 'text-white'
                        }`}
                    >
                        {isBackground
                            ? getTranslation(language, 'shutdown_overlay_bg_title')
                            : getTranslation(language, 'shutdown_overlay_off_title')}
                    </h2>
                    <p className="text-sm text-slate-400 leading-relaxed">
                        {isBackground ? (
                            <>
                                {getTranslation(language, 'shutdown_overlay_bg_msg')}
                                <br />
                                <span className="text-slate-500 text-xs">
                                    {getTranslation(language, 'shutdown_overlay_bg_hint')}
                                </span>
                            </>
                        ) : (
                            getTranslation(language, 'shutdown_overlay_off_msg')
                        )}
                    </p>
                </div>

                {/* Hint */}
                <div className="text-[10px] text-slate-600 font-mono uppercase tracking-wider">
                    Powered by Águia Audio Recorder
                </div>
            </div>
        </div>
    );
};