import React from 'react';
import { Volume2, VolumeX, Mic, Activity, Power } from 'lucide-react';
import { AudioTelemetry } from '../types';

const BAND_COUNT = 24;

const BAND_FREQS = (() => {
    const min = Math.log10(80);
    const max = Math.log10(16000);
    return Array.from({ length: BAND_COUNT }, (_, i) => {
        const t = i / (BAND_COUNT - 1);
        return Math.pow(10, min + t * (max - min));
    });
})();

interface VuMeterProps {
    telemetry: AudioTelemetry;
    inputGain: number;
    onGainChange: (gain: number) => void;
    outputVolume: number;
    onVolumeChange: (vol: number) => void;
    inputLabel: string;
    outputLabel: string;
    saturationLabel: string;
    precisionVuLabel: string;
    inputGainTooltip: string;
    outputVolumeTooltip: string;
    normalLabel: string;
    muteLabel: string;
    maxLabel: string;
    // Spectrum Analyzer
    enableSpectrum: boolean;
    onToggleSpectrum: (enabled: boolean) => void;
}

const dbToPercent = (db: number) => {
    if (db <= -60) return 0;
    if (db >= 0) return 100;
    return Math.round(((db + 60) / 60) * 100);
};

const freqLabel = (f: number) =>
    f >= 1000 ? `${(f / 1000).toFixed(f >= 10000 ? 0 : 1)}kHz` : `${Math.round(f)}Hz`;

const bandColor = (amp: number) => {
    if (amp > 0.86) return '#f87171';
    if (amp > 0.62) return '#fbbf24';
    return '#34d399';
};

export const VuMeter: React.FC<VuMeterProps> = ({
                                                    telemetry,
                                                    inputGain,
                                                    onGainChange,
                                                    outputVolume,
                                                    onVolumeChange,
                                                    inputLabel,
                                                    outputLabel,
                                                    saturationLabel,
                                                    precisionVuLabel,
                                                    inputGainTooltip,
                                                    outputVolumeTooltip,
                                                    normalLabel,
                                                    muteLabel,
                                                    maxLabel,
                                                    enableSpectrum,
                                                    onToggleSpectrum,
                                                }) => {
    const leftPercent = dbToPercent(telemetry.leftDb);
    const rightPercent = dbToPercent(telemetry.rightDb);

    // Fallback: se nao houver bands, preencher com zeros
    const bands = telemetry.bands && telemetry.bands.length > 0
        ? telemetry.bands
        : new Array(BAND_COUNT).fill(0);

    const segments = [
        { db: -60, label: '-60' },
        { db: -48, label: '-48' },
        { db: -36, label: '-36' },
        { db: -24, label: '-24' },
        { db: -18, label: '-18' },
        { db: -12, label: '-12' },
        { db: -6, label: '-6' },
        { db: -3, label: '-3' },
        { db: 0, label: '0 dB' },
    ];

    const getSegmentColor = (segDb: number, active: boolean) => {
        if (!active) return 'bg-slate-800/80';
        if (segDb >= -3) return 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]';
        if (segDb >= -12) return 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.7)]';
        return 'bg-emerald-500 shadow-[0_0_5px_rgba(16,185,129,0.7)]';
    };

    return (
        <div className="bg-slate-900/90 border border-slate-800/90 rounded-2xl p-3 shadow-xl flex flex-col gap-2.5">
            {/* VU Meter Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <h3 className="text-xs font-bold tracking-wider text-slate-200 uppercase font-mono">
                        {precisionVuLabel}
                    </h3>
                </div>
                <div className="flex items-center gap-1.5">
                    {telemetry.isClipping && (
                        <span className="px-2 py-0.5 rounded bg-red-500/20 border border-red-500/50 text-red-400 text-[10px] font-bold font-mono tracking-wider animate-bounce">
                            ⚠️ {saturationLabel}
                        </span>
                    )}
                    {/* Power do Spectrum Analyzer */}
                    <button
                        onClick={() => onToggleSpectrum(!enableSpectrum)}
                        className={`p-1.5 rounded-lg transition-all cursor-pointer border ${
                            enableSpectrum
                                ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300 hover:bg-cyan-500/30'
                                : 'bg-slate-800/80 border-slate-700/60 text-slate-500 hover:text-white hover:border-slate-500'
                        }`}
                        title={enableSpectrum ? 'Spectrum ON' : 'Spectrum OFF'}
                    >
                        <Power className="w-3.5 h-3.5" />
                    </button>
                </div>
            </div>

            {/* Frequency Spectrum Analyzer */}
            {enableSpectrum && (
            <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-2.5 pb-1.5">
                <div className="flex items-center gap-1.5 mb-1.5">
                    <Activity className="w-3 h-3 text-slate-500" />
                    <span className="text-[9px] tracking-[0.12em] text-slate-500 font-mono">80 Hz — 16 kHz</span>
                </div>
                <div className="relative h-20 sm:h-24">
                    <div className="absolute inset-0 flex flex-col justify-between py-0.5">
                        {[0, 1, 2, 3].map((i) => (
                            <div key={i} className="h-px w-full bg-slate-800/50" />
                        ))}
                    </div>
                    <div className="absolute inset-0 flex items-end gap-[2px]">
                        {bands.map((amp: number, i: number) => (
                            <div key={i} className="flex-1 h-full flex items-end relative">
                                <div
                                    className="w-full rounded-t-[1px] transition-[height] duration-75"
                                    style={{
                                        height: `${amp * 100}%`,
                                        background: `linear-gradient(to top, ${bandColor(amp)}cc, ${bandColor(amp)}55)`,
                                    }}
                                />
                            </div>
                        ))}
                    </div>
                </div>
                <div className="flex justify-between text-[8.5px] text-slate-600 mt-2 px-0.5 font-mono">
                    {[80, 200, 500, 1000, 3000, 16000].map((f) => (
                        <span key={f}>{freqLabel(f)}</span>
                    ))}
                </div>
            </div>
            )}

            {/* Dual Channel LED Bars */}
            <div className="space-y-2 bg-slate-950/70 p-2.5 rounded-xl border border-slate-800/80 font-mono">
                {/* Channel L */}
                <div className="flex items-center gap-2 sm:gap-3">
                    <span className="text-[11px] font-bold text-slate-400 w-4 shrink-0">L</span>
                    <div className="flex-1 flex gap-1 h-3.5 items-center">
                        {segments.map((seg) => {
                            const active = telemetry.leftDb >= seg.db;
                            return (
                                <div
                                    key={`l-${seg.db}`}
                                    className={`flex-1 h-full rounded-xs transition-colors duration-75 ${getSegmentColor(
                                        seg.db,
                                        active
                                    )}`}
                                    title={`${seg.label} (Canal L)`}
                                />
                            );
                        })}
                    </div>
                    <span className="text-[10px] text-slate-400 w-12 text-right shrink-0">
                        {telemetry.leftDb > -80 ? `${telemetry.leftDb.toFixed(0)} dB` : '-∞'}
                    </span>
                </div>

                {/* Channel R */}
                <div className="flex items-center gap-2 sm:gap-3">
                    <span className="text-[11px] font-bold text-slate-400 w-4 shrink-0">R</span>
                    <div className="flex-1 flex gap-1 h-3.5 items-center">
                        {segments.map((seg) => {
                            const active = telemetry.rightDb >= seg.db;
                            return (
                                <div
                                    key={`r-${seg.db}`}
                                    className={`flex-1 h-full rounded-xs transition-colors duration-75 ${getSegmentColor(
                                        seg.db,
                                        active
                                    )}`}
                                    title={`${seg.label} (Canal R)`}
                                />
                            );
                        })}
                    </div>
                    <span className="text-[10px] text-slate-400 w-12 text-right shrink-0">
                        {telemetry.rightDb > -80 ? `${telemetry.rightDb.toFixed(0)} dB` : '-∞'}
                    </span>
                </div>

                {/* Scale labels */}
                <div className="flex justify-between text-[9px] text-slate-500 pl-6 pr-14 pt-0.5">
                    <span>-60</span>
                    <span>-48</span>
                    <span>-36</span>
                    <span>-24</span>
                    <span>-18</span>
                    <span>-12</span>
                    <span>-6</span>
                    <span className="text-amber-400">-3</span>
                    <span className="text-red-400">0 dB</span>
                </div>
            </div>

            {/* Gain & Volume Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
                {/* Input Gain */}
                <div className="bg-slate-950/40 p-2.5 rounded-xl border border-slate-800/60">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-slate-300 font-medium flex items-center gap-1.5">
                            <Mic className="w-3.5 h-3.5 text-emerald-400" />
                            {inputLabel}
                        </span>
                        <span className="font-mono text-emerald-400 font-semibold text-[11px]">
                            {(inputGain * 100).toFixed(0)}%
                        </span>
                    </div>
                    <input
                        type="range"
                        min="0"
                        max="2"
                        step="0.05"
                        value={inputGain}
                        onChange={(e) => onGainChange(parseFloat(e.target.value))}
                        className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                        title={inputGainTooltip}
                    />
                    <div className="flex justify-between text-[10px] text-slate-500 mt-1 font-mono">
                        <span>0%</span>
                        <span>100% ({normalLabel})</span>
                        <span>200% (+6dB)</span>
                    </div>
                </div>

                {/* Output Monitoring Volume */}
                <div className="bg-slate-950/40 p-2.5 rounded-xl border border-slate-800/60">
                    <div className="flex items-center justify-between text-xs mb-2">
                        <span className="text-slate-300 font-medium flex items-center gap-1.5">
                            {outputVolume > 0 ? (
                                <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                            ) : (
                                <VolumeX className="w-3.5 h-3.5 text-slate-500" />
                            )}
                            {outputLabel}
                        </span>
                        <span className="font-mono text-cyan-400 font-semibold text-[11px]">
                            {(outputVolume * 100).toFixed(0)}%
                        </span>
                    </div>
                    <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.02"
                        value={outputVolume}
                        onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                        className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                        title={outputVolumeTooltip}
                    />
                    <div className="flex justify-between text-[10px] text-slate-500 mt-1 font-mono">
                        <span>0% ({muteLabel})</span>
                        <span>50%</span>
                        <span>100% ({maxLabel})</span>
                    </div>
                </div>
            </div>
        </div>
    );
};