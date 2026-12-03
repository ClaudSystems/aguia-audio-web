import { descarregarFaixa } from '../utils/descarregar';
import React from 'react';
import {
    Play,
    Pause,
    Square,
    Volume2,
    VolumeX,
    Download,
    X,
    Gauge,
    FolderDot,
    SkipBack,
    SkipForward,
    Shuffle,
    Repeat,
    Trash2,
    Scale,
    Scissors,
    Minimize2,
} from 'lucide-react';
import { Track, RepeatMode } from '../types';

interface ActivePlayerBarProps {
    track: Track | null;
    isPlaying: boolean;
    playbackTime: number;
    playbackDuration: number;
    playbackRate: number;
    outputVolume: number;
    isShuffleMode: boolean;
    repeatMode: RepeatMode;
    repeatTimes: number;
    onCycleRepeat: () => void;
    onChangeRepeatTimes: (n: number) => void;
    repeatLabels: { off: string; once: string; times: string; all: string; one: string; hint: string };
    hasNextTrack: boolean;
    hasPreviousTrack: boolean;
    onTogglePlay: () => void;
    onStop: () => void;
    onSeek: (timeSec: number) => void;
    onChangeRate: (rate: number) => void;
    onChangeVolume: (vol: number) => void;
    onClose: () => void;
    onDelete: () => void;
    onNextTrack: () => void;
    onPreviousTrack: () => void;
    onToggleShuffle: () => void;
    // Novas props de tradução
    shuffleOnLabel: string;
    shuffleOffLabel: string;
    previousTrackLabel: string;
    nextTrackLabel: string;
    pauseLabel: string;
    playLabel: string;
    stopPlaybackLabel: string;
    downloadLabel: string;
    closePlayerLabel: string;
    deleteTrackLabel: string;
    onHarmonize: () => void;
    onEdit: () => void;
    onCompress?: () => void;
    compressLabel?: string;
    editLabel: string;
    harmonizeEditingLabel?: string;
    harmonizeLabel: string;
    harmonizeProgress?: { phase: string; current: number; total: number; filename: string } | null;
    harmonizeNotice?: string | null;
    harmonizeMeasuringLabel?: string;
    harmonizeRewritingLabel?: string;
}

export const ActivePlayerBar: React.FC<ActivePlayerBarProps> = ({
                                                                    track,
                                                                    isPlaying,
                                                                    playbackTime,
                                                                    playbackDuration,
                                                                    playbackRate,
                                                                    outputVolume,
                                                                    isShuffleMode,
                                                                    repeatMode,
                                                                    repeatTimes,
                                                                    onCycleRepeat,
                                                                    onChangeRepeatTimes,
                                                                    repeatLabels,
                                                                    hasNextTrack,
                                                                    hasPreviousTrack,
                                                                    onTogglePlay,
                                                                    onStop,
                                                                    onSeek,
                                                                    onChangeRate,
                                                                    onChangeVolume,
                                                                    onClose,
                                                                    onDelete,
                                                                    onNextTrack,
                                                                    onPreviousTrack,
                                                                    onToggleShuffle,
                                                                    shuffleOnLabel,
                                                                    shuffleOffLabel,
                                                                    previousTrackLabel,
                                                                    nextTrackLabel,
                                                                    pauseLabel,
                                                                    playLabel,
                                                                    stopPlaybackLabel,
                                                                    downloadLabel,
                                                                    closePlayerLabel,
                                                                    deleteTrackLabel,
                                                                    onHarmonize,
                                                                    onEdit,
                                                                    onCompress,
                                                                    compressLabel,
                                                                    editLabel,
                                                                    harmonizeEditingLabel,
                                                                    harmonizeLabel,
                                                                    harmonizeProgress,
                                                                    harmonizeNotice,
                                                                    harmonizeMeasuringLabel,
                                                                    harmonizeRewritingLabel,
                                                                }) => {
    if (!track) return null;

    const formatTime = (secs: number) => {
        const m = Math.floor(secs / 60);
        const s = Math.floor(secs % 60);
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    const handleDownload = () => {
        descarregarFaixa(track).catch((e) => alert(`Não foi possível descarregar "${track.filename}": ${(e as Error).message}`));
    };

    const speedOptions = [0.8, 1.0, 1.25, 1.5, 2.0];

    return (
        <div className="fixed bottom-0 left-0 right-0 z-50 bg-slate-900/95 border-t border-emerald-500/40 backdrop-blur-xl shadow-2xl px-4 py-3 text-white transition-all animate-in slide-in-from-bottom duration-300">
            {(harmonizeProgress || harmonizeNotice) && (
                <div className="max-w-7xl mx-auto mb-2 space-y-1">
                    {harmonizeProgress && (
                        <>
                            <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                                <div
                                    className={`h-full bg-cyan-400 transition-all ${harmonizeProgress.total === 0 ? 'animate-pulse w-1/4' : ''}`}
                                    style={harmonizeProgress.total > 0 ? { width: `${Math.round((harmonizeProgress.current / harmonizeProgress.total) * 100)}%` } : undefined}
                                />
                            </div>
                            <p className="text-[11px] font-mono text-cyan-300 truncate">
                                {harmonizeProgress.phase === 'editing' ? harmonizeEditingLabel : harmonizeProgress.phase === 'rewriting' ? harmonizeRewritingLabel : harmonizeMeasuringLabel}
                                {harmonizeProgress.total > 0 ? ` ${harmonizeProgress.current}/${harmonizeProgress.total}` : ''} {harmonizeProgress.filename}
                            </p>
                        </>
                    )}
                    {!harmonizeProgress && harmonizeNotice && (
                        <p className="text-[11px] font-mono text-emerald-300 truncate">{harmonizeNotice}</p>
                    )}
                </div>
            )}
            <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3">
                {/* Left: Track Information & Status */}
                <div className="flex items-center gap-3 w-full md:w-1/4 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center shrink-0 shadow-md">
                        <span className="text-base">🎵</span>
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-bold font-mono truncate text-white">
                                {track.filename}
                            </span>
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono font-bold border border-emerald-500/30 shrink-0">
                                MP3
                            </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-mono mt-0.5">
                            <FolderDot className="w-3 h-3 text-amber-400 shrink-0" />
                            <span className="truncate">{track.path}</span>
                        </div>
                    </div>
                </div>

                {/* Center: Controls & Scrubber */}
                <div className="flex flex-col items-center gap-1.5 w-full md:w-2/4">
                    {/* Action Buttons */}
                    <div className="flex items-center gap-3">
                        {/* Shuffle */}
                        <button
                            onClick={onToggleShuffle}
                            className={`p-2 rounded-lg transition-colors cursor-pointer ${
                                isShuffleMode
                                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                                    : 'bg-slate-800/60 text-slate-400 hover:text-slate-200 border border-transparent'
                            }`}
                            title={isShuffleMode ? shuffleOnLabel : shuffleOffLabel}
                        >
                            <Shuffle className="w-3.5 h-3.5" />
                        </button>

                        {/* Previous */}
                        <button
                            onClick={onPreviousTrack}
                            disabled={!hasPreviousTrack && !isShuffleMode}
                            className="p-2 rounded-lg bg-slate-800/60 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                            title={previousTrackLabel}
                        >
                            <SkipBack className="w-4 h-4" />
                        </button>

                        {/* Play/Pause */}
                        <button
                            onClick={onTogglePlay}
                            className="w-10 h-10 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center shadow-lg shadow-emerald-500/30 active:scale-95 transition-all cursor-pointer"
                            title={isPlaying ? pauseLabel : playLabel}
                        >
                            {isPlaying ? (
                                <Pause className="w-4 h-4 fill-slate-950" />
                            ) : (
                                <Play className="w-4 h-4 fill-slate-950 ml-0.5" />
                            )}
                        </button>

                        {/* Next */}
                        <button
                            onClick={onNextTrack}
                            disabled={!hasNextTrack && !isShuffleMode}
                            className="p-2 rounded-lg bg-slate-800/60 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                            title={nextTrackLabel}
                        >
                            <SkipForward className="w-4 h-4" />
                        </button>

                        {/* Repeat/AutoPlay */}
                        <button
                            onClick={onCycleRepeat}
                            className={`relative p-2 rounded-lg transition-colors cursor-pointer ${
                                repeatMode !== 'off'
                                    ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40'
                                    : 'bg-slate-800/60 text-slate-400 hover:text-slate-200 border border-transparent'
                            }`}
                            title={`${repeatMode === 'times' ? repeatLabels.times.replace('{n}', String(repeatTimes)) : repeatLabels[repeatMode]} - ${repeatLabels.hint}`}
                        >
                            <Repeat className="w-3.5 h-3.5" />
                            {repeatMode !== 'off' && (
                                <span className="absolute -top-1.5 -right-1.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-cyan-500 text-slate-900 text-[9px] font-bold leading-[14px] text-center">
                                    {repeatMode === 'once' ? '1' : repeatMode === 'times' ? `${repeatTimes}x` : repeatMode === 'all' ? '\u221e' : '\u21bb1'}
                                </span>
                            )}
                        </button>
                        {repeatMode === 'times' && (
                            <div className="flex items-center gap-0.5 text-[11px] font-mono text-cyan-300">
                                <button
                                    onClick={() => onChangeRepeatTimes(repeatTimes - 1)}
                                    className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                                >-</button>
                                <span className="w-6 text-center">{repeatTimes}x</span>
                                <button
                                    onClick={() => onChangeRepeatTimes(repeatTimes + 1)}
                                    className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                                >+</button>
                            </div>
                        )}

                        {/* Stop */}
                        <button
                            onClick={onStop}
                            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
                            title={stopPlaybackLabel}
                        >
                            <Square className="w-3.5 h-3.5" />
                        </button>
                    </div>

                    {/* Timeline Scrubber */}
                    <div className="flex items-center gap-2 w-full font-mono text-[11px] text-slate-400">
                        <span className="w-10 text-right text-slate-300">{formatTime(playbackTime)}</span>
                        <input
                            type="range"
                            min="0"
                            max={playbackDuration || track.duration || 1}
                            step="0.5"
                            value={playbackTime}
                            onChange={(e) => onSeek(parseFloat(e.target.value))}
                            className="flex-1 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-400"
                        />
                        <span className="w-10">{formatTime(playbackDuration || track.duration)}</span>
                    </div>
                </div>

                {/* Right: Playback Speed, Volume, Download & Close */}
                <div className="flex items-center justify-end gap-3 w-full md:w-1/4">
                    {/* Speed selector */}
                    <div className="flex items-center gap-1 bg-slate-800/80 px-2 py-1 rounded-lg border border-slate-700/60 text-xs font-mono">
                        <Gauge className="w-3 h-3 text-slate-400" />
                        <select
                            value={playbackRate}
                            onChange={(e) => onChangeRate(parseFloat(e.target.value))}
                            className="bg-transparent text-slate-200 focus:outline-none cursor-pointer"
                        >
                            {speedOptions.map((rate) => (
                                <option key={rate} value={rate} className="bg-slate-900 text-slate-200">
                                    {rate}x
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Volume */}
                    <div className="hidden sm:flex items-center gap-1.5 bg-slate-800/80 px-2 py-1 rounded-lg border border-slate-700/60 w-28">
                        <button
                            onClick={() => onChangeVolume(outputVolume > 0 ? 0 : 0.8)}
                            className="text-slate-400 hover:text-slate-200"
                        >
                            {outputVolume > 0 ? (
                                <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                            ) : (
                                <VolumeX className="w-3.5 h-3.5 text-slate-500" />
                            )}
                        </button>
                        <input
                            type="range"
                            min="0"
                            max="1"
                            step="0.05"
                            value={outputVolume}
                            onChange={(e) => onChangeVolume(parseFloat(e.target.value))}
                            className="w-full h-1 bg-slate-700 rounded appearance-none accent-cyan-400 cursor-pointer"
                        />
                    </div>

                    {/* Download */}
                    <button
                        onClick={handleDownload}
                        className="p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
                        title={downloadLabel}
                    >
                        <Download className="w-3.5 h-3.5" />
                    </button>

                    {/* Cortar / dividir faixa */}
                    <button
                        onClick={onEdit}
                        className="p-2 rounded-lg bg-slate-800/80 hover:bg-amber-600/80 text-slate-300 hover:text-white transition-colors cursor-pointer"
                        title={editLabel}
                    >
                        <Scissors className="w-3.5 h-3.5" />
                    </button>

                    {/* Reduzir o tamanho do ficheiro */}
                    {onCompress && (
                        <button
                            onClick={onCompress}
                            className="p-2 rounded-lg bg-slate-800/80 hover:bg-sky-600/80 text-slate-300 hover:text-white transition-colors cursor-pointer"
                            title={compressLabel}
                        >
                            <Minimize2 className="w-3.5 h-3.5" />
                        </button>
                    )}

                    {/* Harmonizar volume da pasta */}
                    <button
                        onClick={onHarmonize}
                        className={`p-2 rounded-lg bg-slate-800/80 hover:bg-cyan-600/80 hover:text-white transition-colors cursor-pointer ${track?.gainDb != null ? 'text-cyan-300' : 'text-slate-300'}`}
                        title={harmonizeLabel}
                    >
                        <Scale className="w-3.5 h-3.5" />
                    </button>

                    {/* Delete current track */}
                    <button
                        onClick={onDelete}
                        className="p-2 rounded-lg bg-slate-800/80 hover:bg-rose-600/80 text-slate-300 hover:text-white transition-colors cursor-pointer"
                        title={deleteTrackLabel}
                    >
                        <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    {/* Close Player */}
                    <button
                        onClick={onClose}
                        className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                        title={closePlayerLabel}
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            </div>
        </div>
    );
};