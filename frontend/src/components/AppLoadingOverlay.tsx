import React from 'react';
import { Loader2, Wifi, Server, AlertTriangle } from 'lucide-react';
import { Language } from '../types';
import { getTranslation } from '../i18n';

interface AppLoadingOverlayProps {
    isVisible: boolean;
    language: Language;
    serverLabel: string;
}

export const AppLoadingOverlay: React.FC<AppLoadingOverlayProps> = ({
                                                                        isVisible,
                                                                        language,
                                                                        serverLabel,
                                                                    }) => {
    // Bloquear scroll do body enquanto visível
    React.useEffect(() => {
        if (isVisible) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => { document.body.style.overflow = ''; };
    }, [isVisible]);

    if (!isVisible) return null;

    return (
        <div className="fixed inset-0 z-[200] bg-slate-950/98 backdrop-blur-md flex items-center justify-center animate-in fade-in duration-200 overscroll-none">
            <div className="flex flex-col items-center gap-6 max-w-md px-6 text-center">
                {/* Ícone animado */}
                <div className="relative">
                    <div className="w-20 h-20 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                        <Server className="w-10 h-10 text-emerald-400" />
                    </div>
                    <div className="absolute inset-0 rounded-2xl border-2 border-emerald-500/40 animate-ping" />
                </div>

                {/* Título */}
                <div className="space-y-2">
                    <h2 className="text-lg font-bold text-white tracking-wide font-mono uppercase flex items-center justify-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                        {getTranslation(language, 'loading_title')}
                    </h2>
                    <p className="text-sm text-slate-400">
                        {getTranslation(language, 'loading_subtitle')}
                    </p>
                </div>

                {/* Dots animados */}
                <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" style={{ animationDelay: '0ms' }} />
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" style={{ animationDelay: '200ms' }} />
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" style={{ animationDelay: '400ms' }} />
                </div>

                {/* Hint principal */}
                <div className="bg-slate-900/80 border border-slate-800 rounded-xl px-4 py-3 flex items-center gap-2 text-xs text-slate-400 max-w-sm">
                    <Wifi className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{getTranslation(language, 'loading_hint')}</span>
                </div>

                {/* Dica extra */}
                <div className="bg-amber-950/30 border border-amber-500/30 rounded-xl px-4 py-3 flex items-start gap-2 text-xs text-amber-200/80 max-w-sm text-left">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span>
                        <strong className="text-amber-300">
                            {getTranslation(language, 'loading_app_hint')}
                        </strong>{' '}
                        {getTranslation(language, 'loading_refresh_hint')}
                    </span>
                </div>

                {/* Server URL */}
                <div className="text-[10px] text-slate-600 font-mono uppercase tracking-wider">
                    {serverLabel}
                </div>
            </div>
        </div>
    );
};