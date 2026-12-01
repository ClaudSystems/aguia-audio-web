import React, { useState } from 'react';
import { Scale, X, AlertTriangle } from 'lucide-react';

interface HarmonizeModalProps {
    show: boolean;
    onClose: () => void;
    folderName: string;
    trackCount: number;
    hasStoredGains: boolean;
    enabled: boolean;
    onToggleEnabled: (enabled: boolean) => void;
    progress: { phase: string; current: number; total: number; filename: string } | null;
    result: any | null;
    onRun: (mode: 'playback' | 'rewrite') => void;
    onClear: () => void;
    t: (key: string) => string;
}

export const HarmonizeModal: React.FC<HarmonizeModalProps> = ({
    show, onClose, folderName, trackCount, hasStoredGains, enabled, onToggleEnabled,
    progress, result, onRun, onClear, t,
}) => {
    const [mode, setMode] = useState<'playback' | 'rewrite'>('playback');
    const [confirmed, setConfirmed] = useState(false);
    if (!show) return null;

    const running = progress !== null;
    const tooFew = trackCount < 2;
    const canRun = !running && !tooFew && (mode === 'playback' || confirmed);
    const pct = progress && progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

    const option = (value: 'playback' | 'rewrite', title: string, desc: string) => (
        <label className={`flex items-start gap-2 p-3 rounded-xl border cursor-pointer ${mode === value ? 'border-cyan-400 bg-cyan-500/10' : 'border-slate-700'}`}>
            <input type="radio" name="harm-mode" checked={mode === value} disabled={running}
                   onChange={() => { setMode(value); setConfirmed(false); }} className="mt-1" />
            <span>
                <span className="block text-sm font-semibold text-white">{title}</span>
                <span className="block text-[11px] text-slate-400 mt-0.5">{desc}</span>
            </span>
        </label>
    );

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
            <div className="bg-slate-900 border border-cyan-500/40 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
                <div className="flex items-start justify-between">
                    <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-300">
                        <Scale className="w-5 h-5" />
                    </div>
                    <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white">
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div>
                    <h3 className="text-base font-bold text-white font-mono">{t('harm_title')}</h3>
                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{t('harm_desc')}</p>
                    <p className="text-[11px] font-mono text-cyan-300 mt-2">
                        {t('harm_folder')}: {folderName} ({trackCount})
                    </p>
                </div>

                <div className="space-y-2">
                    {option('playback', t('harm_mode_playback'), t('harm_mode_playback_desc'))}
                    {option('rewrite', t('harm_mode_rewrite'), t('harm_mode_rewrite_desc'))}
                </div>

                {mode === 'rewrite' && (
                    <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-800/40 text-[11px] text-rose-300 space-y-2">
                        <div className="flex items-start gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                            <span>{t('harm_rewrite_warning')}</span>
                        </div>
                        <label className="flex items-center gap-2 cursor-pointer">
                            <input type="checkbox" checked={confirmed} disabled={running}
                                   onChange={(e) => setConfirmed(e.target.checked)} />
                            <span>{t('harm_rewrite_confirm')}</span>
                        </label>
                    </div>
                )}

                {tooFew && <p className="text-[11px] text-amber-300">{t('harm_min_tracks')}</p>}

                {running && (
                    <div className="space-y-1">
                        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                            <div className="h-full bg-cyan-400 transition-all" style={{ width: `${pct}%` }} />
                        </div>
                        <p className="text-[11px] font-mono text-slate-400 truncate">
                            {progress!.phase === 'rewriting' ? t('harm_rewriting') : t('harm_measuring')}
                            {' '}{progress!.current}/{progress!.total} {progress!.filename}
                        </p>
                    </div>
                )}

                {result && !running && (
                    <div className={`p-2.5 rounded-lg text-[11px] font-mono border ${result.success ? 'bg-emerald-950/40 border-emerald-800/40 text-emerald-300' : 'bg-rose-950/40 border-rose-800/40 text-rose-300'}`}>
                        {result.success ? (
                            <>
                                <div>{t('harm_done')}</div>
                                <div>{t('harm_target')}: {result.target_lufs} LUFS</div>
                                <div>{t('harm_changed')}: {result.changed}</div>
                                {result.failed > 0 && <div>{t('harm_failed')}: {result.failed}</div>}
                            </>
                        ) : (
                            <div>{t('harm_error')}: {result.error}</div>
                        )}
                    </div>
                )}

                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={enabled} onChange={(e) => onToggleEnabled(e.target.checked)} />
                    <span>{t('harm_apply_toggle')}</span>
                </label>

                <div className="flex items-center justify-between gap-2">
                    <button onClick={onClear} disabled={running || !hasStoredGains}
                            className="px-3 py-2 rounded-lg text-xs border border-slate-600 text-slate-300 disabled:opacity-40 hover:bg-slate-800">
                        {t('harm_clear')}
                    </button>
                    <div className="flex gap-2">
                        <button onClick={onClose} className="px-3 py-2 rounded-lg text-xs border border-slate-600 text-slate-300 hover:bg-slate-800">
                            {t('harm_close')}
                        </button>
                        <button onClick={() => onRun(mode)} disabled={!canRun}
                                className="px-4 py-2 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white disabled:opacity-40">
                            {running ? t('harm_running') : t('harm_run')}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
