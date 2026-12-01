import React, { useState, useEffect } from 'react';
import { Sparkles, Check, Music, Mic, Zap, Crown, Eye, EyeOff } from 'lucide-react';
import { SilenceConfig } from '../types';

interface SilenceConfigPanelProps {
    config: SilenceConfig;
    onUpdateConfig: (config: Partial<SilenceConfig>) => void;
    autoStopSilenceSeconds: number;
    onUpdateAutoStop: (seconds: number) => void;
    language: string;
    title: string;
    thresholdLabel: string;
    durationLabel: string;
    minTrackDurationLabel: string;
    presetsLabel: string;
    hasProAccess: boolean;
    onOpenPremium: () => void;
    unlockProLabel: string;
    buyProLabel: string;
    preset1Name: string;
    preset1Desc: string;
    preset2Name: string;
    preset2Desc: string;
    preset3Name: string;
    preset3Desc: string;

    autoStopTitle: string;
    autoStopActiveLabel: string;
    autoStopInactiveLabel: string;
    autoStopSecondsLabel: string;
    autoStopHintContinuous: string;
    autoStopHintSplit: string;
    // Smart Cut (novas)
    smartCutActiveLabel: string;
    smartCutInactiveLabel: string;
    smartCutCutsAfterLabel: string;
    smartCutOfSilenceLabel: string;
}

const STORAGE_KEY = 'aguia_silence_panel_hidden';

export const SilenceConfigPanel: React.FC<SilenceConfigPanelProps> = ({
                                                                          config,
                                                                          onUpdateConfig,
                                                                          autoStopSilenceSeconds,
                                                                          onUpdateAutoStop,
                                                                          title,
                                                                          thresholdLabel,
                                                                          durationLabel,
                                                                          minTrackDurationLabel,
                                                                          presetsLabel,
                                                                          hasProAccess,
                                                                          onOpenPremium,
                                                                          unlockProLabel,
                                                                          buyProLabel,
                                                                          preset1Name,
                                                                          preset1Desc,
                                                                          preset2Name,
                                                                          preset2Desc,
                                                                          preset3Name,
                                                                          preset3Desc,
                                                                          autoStopTitle,
                                                                          autoStopActiveLabel,
                                                                          autoStopInactiveLabel,
                                                                          autoStopSecondsLabel,
                                                                          autoStopHintContinuous,
                                                                          autoStopHintSplit,
                                                                          smartCutActiveLabel,
                                                                          smartCutInactiveLabel,
                                                                          smartCutCutsAfterLabel,
                                                                          smartCutOfSilenceLabel,
                                                                      }) => {
    // Estado "hidden" persistido em localStorage (default: aberto)
    const [isHidden, setIsHidden] = useState<boolean>(() => {
        try {
            return localStorage.getItem(STORAGE_KEY) === 'true';
        } catch {
            return false;
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, String(isHidden));
        } catch {}
    }, [isHidden]);

    if (!hasProAccess) {
        return (
            <div className="bg-slate-900/80 border border-amber-500/30 rounded-2xl p-4 shadow-lg space-y-3 relative overflow-hidden">
                {/* Glow decorativo */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl pointer-events-none -mr-10 -mt-10" />

                {/* Header */}
                <div className="flex items-center gap-2 relative">
                    <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400">
                        <Sparkles className="w-3.5 h-3.5" />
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
                        {unlockProLabel}
                    </p>
                </div>

                {/* Botão */}
                <button
                    onClick={onOpenPremium}
                    className="w-full py-2 px-4 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-400 hover:to-yellow-500 text-white text-xs font-bold cursor-pointer transition-all shadow-lg shadow-amber-500/20 relative"
                >
                    👑 {buyProLabel}
                </button>
            </div>
        );
    }

    const presets = [
        {
            name: preset1Name,
            desc: preset1Desc,
            icon: Music,
            color: 'emerald',
            cfg: { thresholdDb: -42, minSilenceDuration: 1.8, minTrackDuration: 6 },
        },
        {
            name: preset2Name,
            desc: preset2Desc,
            icon: Mic,
            color: 'cyan',
            cfg: { thresholdDb: -36, minSilenceDuration: 2.5, minTrackDuration: 12 },
        },
        {
            name: preset3Name,
            desc: preset3Desc,
            icon: Zap,
            color: 'amber',
            cfg: { thresholdDb: -52, minSilenceDuration: 1.2, minTrackDuration: 4 },
        },
    ];

    const colorMap: Record<string, { active: string; icon: string }> = {
        emerald: {
            active: 'bg-emerald-500/15 border-emerald-500/50 text-white',
            icon: 'text-emerald-400',
        },
        cyan: {
            active: 'bg-cyan-500/15 border-cyan-500/50 text-white',
            icon: 'text-cyan-400',
        },
        amber: {
            active: 'bg-amber-500/15 border-amber-500/50 text-white',
            icon: 'text-amber-400',
        },
    };

    return (
        <div
            className={`bg-slate-900/80 border border-slate-800 rounded-2xl shadow-lg transition-all ${
                isHidden ? 'p-2 space-y-0' : 'p-4 space-y-4'
            }`}
        >
            {/* Header com botão olho */}
            <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                    <Sparkles className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-xs font-bold text-slate-200 tracking-wide uppercase font-mono">
                    {title}
                </h3>

                {/* Botão olho (só ícone) */}
                <button
                    onClick={() => setIsHidden((v) => !v)}
                    className="ml-auto p-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer border border-slate-700/50"
                >
                    {isHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
            </div>

            {!isHidden && (
                <>
                    {/* Presets */}
                    <div>
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-400 mb-2 uppercase tracking-wider font-mono">
                            <Sparkles className="w-3 h-3 text-amber-400" />
                            <span>{presetsLabel}</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                            {presets.map((p) => {
                                const Icon = p.icon;
                                const isActive =
                                    config.thresholdDb === p.cfg.thresholdDb &&
                                    config.minSilenceDuration === p.cfg.minSilenceDuration &&
                                    config.minTrackDuration === p.cfg.minTrackDuration;
                                const colors = colorMap[p.color];

                                return (
                                    <button
                                        key={p.name}
                                        onClick={() => onUpdateConfig(p.cfg)}
                                        className={`group p-2.5 rounded-xl text-left border-2 transition-all cursor-pointer hover:scale-[1.02] active:scale-98 ${
                                            isActive
                                                ? `${colors.active} shadow-lg`
                                                : 'bg-slate-950/60 border-slate-700/60 text-slate-300 hover:border-slate-500 hover:bg-slate-900'
                                        }`}
                                    >
                                        <div className="flex items-center gap-2 mb-1">
                                            <Icon
                                                className={`w-4 h-4 shrink-0 ${
                                                    isActive ? colors.icon : 'text-slate-500 group-hover:text-slate-400'
                                                }`}
                                            />
                                            <span className="text-[11px] font-bold truncate">{p.name}</span>
                                            {isActive && <Check className="w-3 h-3 text-emerald-400 ml-auto shrink-0" />}
                                        </div>
                                        <p className="text-[9px] text-slate-400 leading-tight truncate">{p.desc}</p>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Sliders */}
                    <div className="grid grid-cols-3 gap-3">
                        {/* Threshold */}
                        <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80">
                            <div className="flex items-center justify-between text-[10px] mb-1.5">
                                <span className="text-slate-400 font-medium font-mono uppercase">{thresholdLabel}</span>
                                <span className="font-mono text-emerald-400 font-bold">{config.thresholdDb} dB</span>
                            </div>
                            <input
                                type="range"
                                min="-60"
                                max="-18"
                                step="1"
                                value={config.thresholdDb}
                                onChange={(e) => onUpdateConfig({ thresholdDb: Number(e.target.value) })}
                                className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                            />
                            <div className="flex justify-between text-[9px] text-slate-600 mt-1 font-mono">
                                <span>−60</span>
                                <span>−18</span>
                            </div>
                        </div>

                        {/* Silence Duration */}
                        <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80">
                            <div className="flex items-center justify-between text-[10px] mb-1.5">
                                <span className="text-slate-400 font-medium font-mono uppercase">{durationLabel}</span>
                                <span className="font-mono text-cyan-400 font-bold">{config.minSilenceDuration}s</span>
                            </div>
                            <input
                                type="range"
                                min="0.5"
                                max="5.0"
                                step="0.1"
                                value={config.minSilenceDuration}
                                onChange={(e) => onUpdateConfig({ minSilenceDuration: Number(e.target.value) })}
                                className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                            />
                            <div className="flex justify-between text-[9px] text-slate-600 mt-1 font-mono">
                                <span>0.5s</span>
                                <span>5.0s</span>
                            </div>
                        </div>

                        {/* Min Track Duration */}
                        <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80">
                            <div className="flex items-center justify-between text-[10px] mb-1.5">
                                <span className="text-slate-400 font-medium font-mono uppercase">{minTrackDurationLabel}</span>
                                <span className="font-mono text-amber-400 font-bold">{config.minTrackDuration}s</span>
                            </div>
                            <input
                                type="range"
                                min="2"
                                max="30"
                                step="1"
                                value={config.minTrackDuration}
                                onChange={(e) => onUpdateConfig({ minTrackDuration: Number(e.target.value) })}
                                className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                            />
                            <div className="flex justify-between text-[9px] text-slate-600 mt-1 font-mono">
                                <span>2s</span>
                                <span>30s</span>
                            </div>
                        </div>
                    </div>

                    {/* Auto-stop — Smart Cut */}
                    <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-2.5 flex items-center gap-3">
                        <button
                            onClick={() => {
                                if (autoStopSilenceSeconds === 0) {
                                    onUpdateAutoStop(60);
                                } else {
                                    onUpdateAutoStop(0);
                                }
                            }}
                            title={autoStopTitle}
                            className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer border-2 ${
                                autoStopSilenceSeconds > 0
                                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                                    : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-500'
                            }`}
                        >
                            {autoStopSilenceSeconds > 0 ? <Check className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
                            <span>
                                {autoStopSilenceSeconds > 0
                                    ? smartCutActiveLabel
                                    : smartCutInactiveLabel}
                            </span>
                        </button>

                        <div className={`flex-1 flex items-center gap-2 transition-opacity ${autoStopSilenceSeconds === 0 ? 'opacity-40 pointer-events-none' : ''}`}>
                            <span className="text-[10px] text-slate-400 font-mono shrink-0 whitespace-nowrap">
                                {smartCutCutsAfterLabel}
                            </span>
                            <input
                                type="range"
                                min="10"
                                max="600"
                                step="10"
                                value={autoStopSilenceSeconds || 60}
                                onChange={(e) => onUpdateAutoStop(Number(e.target.value))}
                                className="flex-1 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-rose-500"
                            />
                            <span className="font-mono text-rose-400 font-bold text-[11px] w-12 text-right shrink-0">
                                {autoStopSilenceSeconds || 60}s
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono shrink-0 whitespace-nowrap">
                                {smartCutOfSilenceLabel}
                            </span>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};