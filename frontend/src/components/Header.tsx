import React from 'react';
import { buyUrl } from '../config/pricing';
import { Settings, Crown, Languages, X, Power } from 'lucide-react';
import { BackendStatus, Language } from '../types';

interface HeaderProps {
    language: Language;
    onLanguageChange: (lang: Language) => void;
    backendStatus: BackendStatus;
    onOpenSettings: () => void;
    trialDaysRemaining: number;
    isTrialActive: boolean;
    isPremium: boolean;
    onOpenPremium: () => void;
    onShutdown: () => void;
    /** Pagina de pagamento indicada pelo backend (licenca); vazio = loja da Kwanga */
    storeUrl?: string | null;
}

export const Header: React.FC<HeaderProps> = ({
                                                  language,
                                                  onLanguageChange,
                                                  backendStatus,
                                                  onOpenSettings,
                                                  trialDaysRemaining,
                                                  isTrialActive,
                                                  isPremium,
                                                  onOpenPremium,
                                                  onShutdown,
                                                  storeUrl,
                                              }) => {
    const [showProBanner, setShowProBanner] = React.useState(true);
    const compra = buyUrl(storeUrl);

    const languageOptions = [
        { code: 'pt', label: 'Português', flag: '🇵🇹' },
        { code: 'en', label: 'English', flag: '🇬🇧' },
        { code: 'es', label: 'Español', flag: '🇪🇸' },
        { code: 'fr', label: 'Français', flag: '🇫🇷' },
        { code: 'zh', label: '中文', flag: '🇨🇳' },
    ];

    return (
        <>
            {/* Banner Pro - visível apenas Free */}
            {!isPremium && showProBanner && (
                <div className="bg-gradient-to-r from-amber-600/30 via-amber-500/20 to-yellow-600/30 border-b border-amber-500/40 px-4 py-2">
                    <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
                        <button
                            onClick={() => window.open(compra, '_blank')}
                            className="flex items-center gap-2 text-xs font-semibold text-amber-200 hover:text-amber-100 cursor-pointer flex-1 text-left"
                            title={compra}
                        >
                            <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                            <span>
                                Ative o <strong>Pro</strong> para remover a publicidade — veja os planos em{' '}
                                <strong className="underline">{new URL(compra).host}</strong>
                            </span>
                        </button>
                        <button
                            onClick={() => setShowProBanner(false)}
                            className="text-amber-400/60 hover:text-amber-300 cursor-pointer shrink-0"
                            title="Dispensar"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>
            )}

            {/* Header principal */}
            <header className="sticky top-0 z-50 bg-slate-950/90 backdrop-blur-xl border-b border-slate-800/80">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
                    <div className="flex items-center justify-between gap-4">
                        {/* Logo & Name */}
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center shrink-0 shadow-lg shadow-emerald-500/20 overflow-hidden">
                                <img
                                    src="/logo64.png"
                                    alt="Águia"
                                    className="w-7 h-7 object-contain"
                                />
                            </div>
                            <div className="min-w-0">
                                <h1 className="text-sm sm:text-base font-bold text-white truncate">
                                    Águia Audio Recorder
                                </h1>
                                <div className="flex items-center gap-2">
                                    <span className="flex items-center gap-1 text-[10px] font-mono text-emerald-400">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                        {backendStatus.connected ? 'Conectado' : 'Offline'}
                                    </span>
                                    {isTrialActive && !isPremium && (
                                        <span className="text-[10px] font-mono text-amber-400">
                                            Trial: {trialDaysRemaining}d
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Right Controls */}
                        <div className="flex items-center gap-2 sm:gap-3">
                            {/* Language Selector */}
                            <div className="flex items-center gap-1 bg-slate-800/60 px-2 py-1.5 rounded-lg border border-slate-700/50">
                                <Languages className="w-3.5 h-3.5 text-slate-400" />
                                <select
                                    value={language}
                                    onChange={(e) => onLanguageChange(e.target.value as Language)}
                                    className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer"
                                >
                                    {languageOptions.map((option) => (
                                        <option key={option.code} value={option.code} className="bg-slate-900 text-slate-200">
                                            {option.flag} {option.label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Pro Button */}
                            {!isPremium ? (
                                <button
                                    onClick={onOpenPremium}
                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-400 hover:to-yellow-500 text-white text-xs font-bold shadow-lg shadow-amber-500/30 active:scale-98 transition-all cursor-pointer"
                                    title="Ativar Versão Pro"
                                >
                                    <Crown className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">Pro</span>
                                </button>
                            ) : (
                                <button
                                    onClick={onOpenPremium}
                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-bold cursor-pointer hover:bg-amber-500/30 transition-all"
                                    title="Licença Pro"
                                >
                                    <Crown className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">PRO</span>
                                </button>
                            )}

                            {/* Settings Button */}
                            <button
                                onClick={onOpenSettings}
                                className="p-2 rounded-lg bg-slate-800/60 hover:bg-slate-700 text-slate-400 hover:text-white transition-all cursor-pointer"
                                title="Configurações"
                            >
                                <Settings className="w-4 h-4" />
                            </button>

                            {/* Shutdown Button */}
                            <button
                                onClick={onShutdown}
                                className="p-2 rounded-lg bg-rose-950/40 hover:bg-rose-900/60 text-rose-400 hover:text-rose-300 border border-rose-800/40 transition-all cursor-pointer"
                                title="Logout / Desligar"
                            >
                                <Power className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                </div>
            </header>
        </>
    );
};