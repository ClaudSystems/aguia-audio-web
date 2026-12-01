import React from 'react';
import {
    Play,
    Square,
    Pause,
    Scissors,
    Clock,
    Radio,
    Timer,
    Lock,
} from 'lucide-react';
import { RecordingState, RecordingMode } from '../types';

interface RecorderConsoleProps {
    recordingState: RecordingState;
    recordingMode: RecordingMode;
    onModeChange: (mode: RecordingMode) => void;
    elapsedMs: number;
    currentTrackElapsedMs: number;
    activeFolderName: string;
    onStart: () => void;
    onStop: () => void;
    onPause: () => void;
    onResume: () => void;
    onSplitNow: () => void;
    onSetTimer: (minutes: number) => void;
    timerMinutes: number;
    startLabel: string;
    stopLabel: string;
    pauseLabel: string;
    resumeLabel: string;
    splitLabel: string;
    splitTooltip: string;
    continuousModeLabel: string;
    autoSplitModeLabel: string;
    continuousDesc: string;
    autoSplitDesc: string;
    hasProAccess: boolean;
    onOpenPremium: () => void;
    destinationLabel: string;
    totalRecordingTime: string;
    recIndicator: string;
    pausedIndicator: string;
    currentTrackLabel: string;
    noTimerLabel: string;
    timerTitle: string;
    rootDirectory: string;
    isProcessing?: boolean;
    silenceCountdown?: { seconds_left: number; total: number; mode: 'continuous' | 'auto_split' } | null;
    autoStopSilenceSeconds?: number;
}

export const RecorderConsole: React.FC<RecorderConsoleProps> = ({
                                                                    recordingState,
                                                                    recordingMode,
                                                                    onModeChange,
                                                                    elapsedMs,
                                                                    currentTrackElapsedMs,
                                                                    activeFolderName: _activeFolderName,
                                                                    onStart,
                                                                    onStop,
                                                                    onPause,
                                                                    onResume,
                                                                    onSplitNow,
                                                                    onSetTimer,
                                                                    timerMinutes,
                                                                    startLabel,
                                                                    stopLabel,
                                                                    pauseLabel,
                                                                    resumeLabel,
                                                                    splitLabel,
                                                                    splitTooltip,
                                                                    continuousModeLabel,
                                                                    autoSplitModeLabel,
                                                                    continuousDesc,
                                                                    autoSplitDesc,
                                                                    hasProAccess,
                                                                    onOpenPremium,
                                                                    destinationLabel: _destinationLabel,
                                                                    totalRecordingTime,
                                                                    recIndicator,
                                                                    pausedIndicator,
                                                                    currentTrackLabel,
                                                                    noTimerLabel,
                                                                    timerTitle,
                                                                    rootDirectory: _rootDirectory,
                                                                    isProcessing = false,
                                                                    silenceCountdown = null,
                                                                    autoStopSilenceSeconds = 0,
                                                                }) => {
    const isRecording = recordingState === 'recording';
    const isPaused = recordingState === 'paused';
    const isActive = isRecording || isPaused;

    const formatTimecode = (totalMs: number) => {
        const totalSecs = Math.floor(totalMs / 1000);
        const hrs = Math.floor(totalSecs / 3600);
        const mins = Math.floor((totalSecs % 3600) / 60);
        const secs = totalSecs % 60;
        const tenths = Math.floor((totalMs % 1000) / 100);

        const pad = (n: number) => n.toString().padStart(2, '0');
        if (hrs > 0) {
            return `${pad(hrs)}:${pad(mins)}:${pad(secs)}.${tenths}`;
        }
        return `${pad(mins)}:${pad(secs)}.${tenths}`;
    };

    const handleAutoSplitClick = () => {
        if (!hasProAccess) {
            onOpenPremium();
            return;
        }
        onModeChange('auto_split');
    };

    return (
        <div className="bg-gradient-to-b from-slate-900 via-slate-900/95 to-slate-950 border border-slate-800 rounded-2xl p-4 sm:p-4 shadow-2xl flex flex-col gap-3 relative overflow-hidden">
            {isRecording && (
                <div className="absolute top-0 right-0 w-72 h-72 bg-red-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20 animate-pulse" />
            )}

            {/* Top bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
                <div className="flex flex-col gap-1.5">
                    <div className="flex items-center p-1 bg-slate-950/80 rounded-xl border border-slate-800/90 w-fit">
                        <button
                            id="mode-auto-split"
                            onClick={handleAutoSplitClick}
                            title={!hasProAccess ? 'Funcionalidade Pro' : undefined}
                            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                recordingMode === 'auto_split' && hasProAccess
                                    ? 'bg-emerald-500 text-slate-950 shadow-md font-bold'
                                    : !hasProAccess
                                        ? 'text-slate-500 hover:text-amber-400 opacity-70'
                                        : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            <Scissors className="w-3.5 h-3.5" />
                            <span>{autoSplitModeLabel}</span>
                            {!hasProAccess && <Lock className="w-3 h-3 text-amber-400" />}
                        </button>
                        <button
                            id="mode-continuous"
                            onClick={() => onModeChange('continuous')}
                            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                                recordingMode === 'continuous'
                                    ? 'bg-cyan-500 text-slate-950 shadow-md font-bold'
                                    : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            <Radio className="w-3.5 h-3.5" />
                            <span>{continuousModeLabel}</span>
                        </button>
                    </div>
                    <p className="text-[11px] text-slate-400 pl-1">
                        {recordingMode === 'auto_split' ? autoSplitDesc : continuousDesc}
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5 text-xs bg-slate-800/60 px-3 py-1.5 rounded-lg border border-slate-700/50 text-slate-300">
                        <Timer className="w-3.5 h-3.5 text-cyan-400" />
                        <select
                            value={timerMinutes}
                            onChange={(e) => onSetTimer(Number(e.target.value))}
                            className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer"
                            title={timerTitle}
                        >
                            <option value={0} className="bg-slate-900">{noTimerLabel}</option>
                            <option value={5} className="bg-slate-900">5 min</option>
                            <option value={10} className="bg-slate-900">10 min</option>
                            <option value={15} className="bg-slate-900">15 min</option>
                            <option value={30} className="bg-slate-900">30 min</option>
                            <option value={60} className="bg-slate-900">60 min</option>
                            <option value={120} className="bg-slate-900">120 min</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Main Console */}
            <div className="flex flex-col md:flex-row items-center justify-between gap-4 py-0">
                <div className="flex flex-col items-center md:items-start gap-1">
                    <div className="flex items-center gap-2 text-xs text-slate-400 uppercase tracking-widest font-mono">
                        <Clock className="w-3.5 h-3.5 text-slate-500" />
                        <span>{totalRecordingTime}</span>
                        {isRecording && (
                            <span className="flex items-center gap-1 text-red-400 font-bold ml-1 animate-pulse">
                                <span className="w-2 h-2 rounded-full bg-red-500" /> {recIndicator}
                            </span>
                        )}
                        {isPaused && (
                            <span className="flex items-center gap-1 text-yellow-400 font-bold ml-1">
                                <span className="w-2 h-2 rounded-full bg-yellow-400" /> {pausedIndicator}
                            </span>
                        )}
                    </div>

                    <div
                        className={`font-mono text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight select-none transition-colors ${
                            isRecording
                                ? 'text-white drop-shadow-[0_0_15px_rgba(239,68,68,0.3)]'
                                : isPaused
                                    ? 'text-yellow-300'
                                    : 'text-slate-400'
                        }`}
                    >
                        {formatTimecode(elapsedMs)}
                    </div>

                    {isActive && recordingMode === 'auto_split' && (
                        <div className="flex items-center gap-2 text-xs text-slate-400 font-mono bg-slate-950/60 px-2.5 py-1 rounded-md border border-slate-800">
                            <span className="text-emerald-400 font-semibold">{currentTrackLabel}</span>
                            <span>{formatTimecode(currentTrackElapsedMs)}</span>
                        </div>
                    )}

                    {isActive && silenceCountdown && silenceCountdown.seconds_left > 0 && autoStopSilenceSeconds > 0 && (
                        <div className="flex items-center gap-2 text-xs bg-rose-950/40 border border-rose-500/40 px-3 py-1.5 rounded-lg text-rose-300 font-mono animate-pulse mt-1">
                            <span className="w-2 h-2 rounded-full bg-rose-400" />
                            <span className="font-bold">
                                {silenceCountdown.mode === 'continuous' ? '⏸ Pausa' : '⏹ Paragem'} em {Math.ceil(silenceCountdown.seconds_left)}s
                            </span>
                        </div>
                    )}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                    {!isActive ? (
                        <button
                            id="start-recording-btn"
                            onClick={onStart}
                            disabled={isProcessing}
                            className={`relative group px-5 sm:px-7 py-2.5 sm:py-3 rounded-xl font-bold text-sm sm:text-base text-white bg-gradient-to-r from-red-600 via-rose-600 to-red-600 hover:from-red-500 hover:to-rose-500 shadow-xl shadow-red-600/30 active:scale-98 transition-all flex items-center gap-3 border border-red-400/30 ${
                                isProcessing
                                    ? 'opacity-40 cursor-not-allowed pointer-events-none'
                                    : 'cursor-pointer'
                            }`}
                        >
                            <div className="w-3.5 h-3.5 rounded-full bg-white animate-ping" />
                            <span>{startLabel}</span>
                        </button>
                    ) : (
                        <>
                            <button
                                id="pause-resume-btn"
                                onClick={isPaused ? onResume : onPause}
                                className="px-3.5 sm:px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm text-slate-200 bg-slate-800 hover:bg-slate-700 active:scale-98 border border-slate-700 transition-all flex items-center gap-2 cursor-pointer shadow-lg"
                            >
                                {isPaused ? (
                                    <>
                                        <Play className="w-4 h-4 text-emerald-400 fill-emerald-400" />
                                        <span>{resumeLabel}</span>
                                    </>
                                ) : (
                                    <>
                                        <Pause className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                                        <span>{pauseLabel}</span>
                                    </>
                                )}
                            </button>

                            <button
                                id="split-now-btn"
                                onClick={onSplitNow}
                                title={splitTooltip}
                                className="px-3.5 sm:px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm text-slate-200 bg-emerald-950/60 hover:bg-emerald-900/80 active:scale-98 border border-emerald-600/60 transition-all flex items-center gap-2 cursor-pointer shadow-lg text-emerald-300"
                            >
                                <Scissors className="w-4 h-4 text-emerald-400" />
                                <span>{splitLabel}</span>
                            </button>

                            <button
                                id="stop-recording-btn"
                                onClick={onStop}
                                className="px-4 sm:px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white bg-red-600 hover:bg-red-500 active:scale-98 shadow-xl shadow-red-600/30 transition-all flex items-center gap-2 cursor-pointer"
                            >
                                <Square className="w-4 h-4 fill-white" />
                                <span>{stopLabel}</span>
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};