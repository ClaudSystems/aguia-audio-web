import React, { useState, useEffect, useRef } from 'react';
import {
    Settings,
    Mic,
    Radio,
    Server,
    X,
    RefreshCw,
    FolderOpen,
    HardDrive,
    Crown,
    Lock,
    Volume2,
    VolumeX,
} from 'lucide-react';
import { AudioDevice, BackendStatus } from '../types';

interface AudioSettingsModalProps {
    show: boolean;
    onClose: () => void;
    audioDevices: AudioDevice[];
    selectedDeviceId: string;
    onDeviceChange: (id: string) => void;
    onRefreshDevices: () => void;
    backendStatus: BackendStatus;
    onUpdateBackendUrl: (url: string) => void;
    rootDirectory: string;
    onSetRootDirectory: (directory: string) => void;
    title: string;
    subtitle: string;
    captureDeviceLabel: string;
    refreshListLabel: string;
    systemAudioLabel: string;
    inputDeviceLabel: string;
    captureHintLabel: string;
    rootFolderLabel: string;
    saveLabel: string;
    currentLabel: string;
    resolutionCodecLabel: string;
    sampleRateLabel: string;
    sampleRateValueLabel: string;
    outputFormatLabel: string;
    formatValueLabel: string;
    backendConnectionLabel: string;
    connectLabel: string;
    connectedBackendLabel: string;
    offlineBackendLabel: string;
    doneLabel: string;
    // Output format
    outputFormat: string;
    onUpdateOutputFormat: (format: string) => void;
    formatMp3Label: string;
    formatOpusLabel: string;
    formatBothLabel: string;
    formatHintLabel: string;
    // Quality
    mp3Bitrate: string;
    onUpdateMp3Bitrate: (bitrate: string) => void;
    opusBitrate: string;
    onUpdateOpusBitrate: (bitrate: string) => void;
    qualityLabel: string;
    mp3BitrateLabel: string;
    opusBitrateLabel: string;
    // Ignorar sons do Windows
    ignoreWindowsSounds: boolean;
    onUpdateIgnoreWindowsSounds: (enabled: boolean) => void;
    pycawAvailable: boolean;
    // Fonte de áudio
    audioSource: string;
    onUpdateAudioSource: (source: string) => void;
    audioSourceInfo: any;
    mixRatio: number;
    onUpdateMixRatio: (ratio: number) => void;
    micVolume: number;
    onUpdateMicVolume: (volume: number) => void;
    // Labels i18n
    audioSourceLabel: string;
    audioSourceSystemLabel: string;
    audioSourceMicLabel: string;
    audioSourceMixedLabel: string;
    audioSourceDeviceLabel: string;
    mixBalanceLabel: string;
    micVolumeLabel: string;
    // Envio de logs (privacidade)
    sendLogs: boolean;
    onUpdateSendLogs: (enabled: boolean) => void;
    privacyLabel: string;
    sendLogsLabel: string;
    sendLogsHint: string;
    // Pro features
    hasProAccess: boolean;
    onOpenPremium: () => void;
}

export const AudioSettingsModal: React.FC<AudioSettingsModalProps> = ({
                                                                          show,
                                                                          onClose,
                                                                          audioDevices,
                                                                          selectedDeviceId,
                                                                          onDeviceChange,
                                                                          onRefreshDevices,
                                                                          backendStatus,
                                                                          onUpdateBackendUrl,
                                                                          rootDirectory,
                                                                          onSetRootDirectory,
                                                                          title,
                                                                          subtitle,
                                                                          captureDeviceLabel,
                                                                          refreshListLabel,
                                                                          systemAudioLabel,
                                                                          inputDeviceLabel,
                                                                          captureHintLabel,
                                                                          rootFolderLabel,
                                                                          saveLabel,
                                                                          currentLabel,
                                                                          resolutionCodecLabel,
                                                                          sampleRateLabel,
                                                                          sampleRateValueLabel,
                                                                          outputFormatLabel,
                                                                          formatValueLabel,
                                                                          backendConnectionLabel,
                                                                          connectLabel,
                                                                          connectedBackendLabel,
                                                                          offlineBackendLabel,
                                                                          doneLabel,
                                                                          outputFormat,
                                                                          onUpdateOutputFormat,
                                                                          formatMp3Label,
                                                                          formatOpusLabel,
                                                                          formatBothLabel,
                                                                          formatHintLabel,
                                                                          mp3Bitrate,
                                                                          onUpdateMp3Bitrate,
                                                                          opusBitrate,
                                                                          onUpdateOpusBitrate,
                                                                          qualityLabel,
                                                                          mp3BitrateLabel,
                                                                          opusBitrateLabel,
                                                                          ignoreWindowsSounds,
                                                                          onUpdateIgnoreWindowsSounds,
                                                                          pycawAvailable,
                                                                          audioSource,
                                                                          onUpdateAudioSource,
                                                                          audioSourceInfo,
                                                                          mixRatio,
                                                                          onUpdateMixRatio,
                                                                          micVolume,
                                                                          onUpdateMicVolume,
                                                                          audioSourceLabel,
                                                                          audioSourceSystemLabel,
                                                                          audioSourceMicLabel,
                                                                          audioSourceMixedLabel,
                                                                          audioSourceDeviceLabel,
                                                                          mixBalanceLabel,
                                                                          micVolumeLabel,
                                                                          sendLogs,
                                                                          onUpdateSendLogs,
                                                                          privacyLabel,
                                                                          sendLogsLabel,
                                                                          sendLogsHint,
                                                                          hasProAccess,
                                                                          onOpenPremium,
                                                                      }) => {
    const [serverUrlInput, setServerUrlInput] = useState(backendStatus.serverUrl);
    const [rootDirectoryInput, setRootDirectoryInput] = useState(rootDirectory);
    const panelRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setRootDirectoryInput(rootDirectory);
    }, [rootDirectory]);

    // Fechar com Escape
    useEffect(() => {
        if (!show) return;
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', handleEscape);
        return () => document.removeEventListener('keydown', handleEscape);
    }, [show, onClose]);

    // Fechar ao clicar fora
    useEffect(() => {
        if (!show) return;
        const handleClickOutside = (e: MouseEvent) => {
            if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
                onClose();
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [show, onClose]);

    if (!show) return null;

    return (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm animate-in fade-in duration-150">
            <div
                ref={panelRef}
                className="w-full max-w-lg h-full bg-slate-900 border-l border-slate-700/80 shadow-2xl flex flex-col text-white animate-in slide-in-from-right duration-200"
            >
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4 bg-slate-950/40">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
                            <Settings className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold tracking-wide uppercase font-mono">
                                {title}
                            </h3>
                            <p className="text-xs text-slate-400">{subtitle}</p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Scrollable Content */}
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
                    {/* Section 1: Audio Device Input */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5 font-mono">
                                <Mic className="w-3.5 h-3.5 text-emerald-400" />
                                {captureDeviceLabel}
                            </label>
                            <button
                                onClick={onRefreshDevices}
                                className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer"
                            >
                                <RefreshCw className="w-3 h-3" />
                                <span>{refreshListLabel}</span>
                            </button>
                        </div>

                        <select
                            value={selectedDeviceId}
                            onChange={(e) => onDeviceChange(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none cursor-pointer"
                        >
                            <option value="default">{systemAudioLabel}</option>
                            {audioDevices.map((d) => (
                                <option key={d.deviceId} value={d.deviceId}>
                                    {d.label || `${inputDeviceLabel} ${d.deviceId.slice(0, 8)}`}
                                </option>
                            ))}
                        </select>
                        <p className="text-[11px] text-slate-500">{captureHintLabel}</p>
                    </div>

                    {/* Section 1.5: Audio Source */}
                    <div className="space-y-2 pt-3 border-t border-slate-800">
                        <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5 font-mono">
                            <Radio className="w-3.5 h-3.5 text-cyan-400" />
                            {audioSourceLabel}
                        </label>

                        {/* Seletor: System / Mic / Mixed */}
                        <div className="grid grid-cols-3 gap-2">
                            <button
                                onClick={() => onUpdateAudioSource('system')}
                                className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                                    audioSource === 'system'
                                        ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300'
                                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                                }`}
                            >
                                {audioSourceSystemLabel}
                            </button>
                            <button
                                onClick={() => onUpdateAudioSource('microphone')}
                                className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                                    audioSource === 'microphone'
                                        ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                                }`}
                            >
                                {audioSourceMicLabel}
                            </button>
                            <button
                                onClick={() => onUpdateAudioSource('mixed')}
                                className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                                    audioSource === 'mixed'
                                        ? 'bg-violet-500/20 border-violet-500/50 text-violet-300'
                                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                                }`}
                            >
                                {audioSourceMixedLabel}
                            </button>
                        </div>

                        {/* Dispositivo ativo */}
                        {audioSourceInfo && (
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                                <Mic className="w-3 h-3" />
                                <span>
                                    {audioSourceDeviceLabel}: {
                                        audioSource === 'mixed'
                                            ? `${audioSourceInfo.system_device || '?'} + ${audioSourceInfo.mic_device || '?'}`
                                            : (audioSourceInfo.device_name || '—')
                                    }
                                </span>
                            </div>
                        )}

                        {/* Controlos mixed */}
                        {audioSource === 'mixed' && (
                            <div className="space-y-3 pt-2">
                                {/* Mix ratio */}
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                                        <span>{mixBalanceLabel}</span>
                                        <span className="text-cyan-400 font-bold">
                                            {Math.round(mixRatio * 100)}% mic
                                        </span>
                                    </div>
                                    <input
                                        type="range"
                                        min="0"
                                        max="1"
                                        step="0.01"
                                        value={mixRatio}
                                        onChange={(e) => onUpdateMixRatio(parseFloat(e.target.value))}
                                        className="w-full accent-cyan-500 cursor-pointer"
                                    />
                                    <div className="flex justify-between text-[10px] text-slate-500">
                                        <span>System</span>
                                        <span>Mic</span>
                                    </div>
                                </div>

                                {/* Mic volume */}
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                                        <span>{micVolumeLabel}</span>
                                        <span className="text-emerald-400 font-bold">
                                            {Math.round(micVolume * 100)}%
                                        </span>
                                    </div>
                                    <input
                                        type="range"
                                        min="0"
                                        max="2"
                                        step="0.05"
                                        value={micVolume}
                                        onChange={(e) => onUpdateMicVolume(parseFloat(e.target.value))}
                                        className="w-full accent-emerald-500 cursor-pointer"
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Section 2: Root Directory */}
                    <div className="space-y-2 pt-3 border-t border-slate-800">
                        <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5 font-mono">
                            <FolderOpen className="w-3.5 h-3.5 text-emerald-400" />
                            {rootFolderLabel}
                        </label>
                        <div className="flex items-center gap-2">
                            <input
                                type="text"
                                value={rootDirectoryInput}
                                onChange={(e) => setRootDirectoryInput(e.target.value)}
                                placeholder="C:/Users/calen/Music/AguiaRecordings"
                                className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-200 focus:border-emerald-500 focus:outline-none"
                            />
                            <button
                                onClick={() => onSetRootDirectory(rootDirectoryInput)}
                                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer transition-colors"
                            >
                                {saveLabel}
                            </button>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                            <HardDrive className="w-3 h-3" />
                            <span>{currentLabel}: {rootDirectory}</span>
                        </div>
                    </div>

                    {/* Section 3: Studio Audio Quality */}
                    <div className="space-y-3 pt-3 border-t border-slate-800">
                        <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5 font-mono">
                            <Radio className="w-3.5 h-3.5 text-cyan-400" />
                            {resolutionCodecLabel}
                        </label>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
                                <div className="text-xs font-bold text-white">{sampleRateLabel}</div>
                                <div className="text-[11px] font-mono text-emerald-400 mt-0.5">{sampleRateValueLabel}</div>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
                                <div className="text-xs font-bold text-white">{outputFormatLabel}</div>
                                <div className="text-[11px] font-mono text-cyan-400 mt-0.5">{formatValueLabel}</div>
                            </div>
                        </div>

                        {/* Output Format Selector */}
                        <div className="space-y-2">
                            <label className="text-xs font-semibold text-slate-300 font-mono">
                                {outputFormatLabel}
                            </label>
                            <div className="grid grid-cols-3 gap-2">
                                <button
                                    onClick={() => onUpdateOutputFormat('mp3')}
                                    className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                                        outputFormat === 'mp3'
                                            ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300'
                                            : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                                    }`}
                                >
                                    {formatMp3Label}
                                </button>
                                <button
                                    onClick={() => hasProAccess ? onUpdateOutputFormat('opus') : onOpenPremium()}
                                    title={!hasProAccess ? 'Funcionalidade Pro' : undefined}
                                    className={`relative px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                                        !hasProAccess
                                            ? 'bg-slate-950/40 border-slate-800 text-slate-500 hover:border-amber-500/40 hover:text-amber-400'
                                            : outputFormat === 'opus'
                                                ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300'
                                                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                                    }`}
                                >
                                    <span className="flex items-center justify-center gap-1">
                                        {formatOpusLabel}
                                        {!hasProAccess && <Lock className="w-3 h-3 text-amber-400" />}
                                    </span>
                                </button>
                                <button
                                    onClick={() => hasProAccess ? onUpdateOutputFormat('both') : onOpenPremium()}
                                    title={!hasProAccess ? 'Funcionalidade Pro' : undefined}
                                    className={`relative px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                                        !hasProAccess
                                            ? 'bg-slate-950/40 border-slate-800 text-slate-500 hover:border-amber-500/40 hover:text-amber-400'
                                            : outputFormat === 'both'
                                                ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300'
                                                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                                    }`}
                                >
                                    <span className="flex items-center justify-center gap-1">
                                        {formatBothLabel}
                                        {!hasProAccess && <Lock className="w-3 h-3 text-amber-400" />}
                                    </span>
                                </button>
                            </div>
                            <p className="text-[11px] text-slate-500">{formatHintLabel}</p>
                        </div>

                        {/* Quality Selector */}
                        <div className="space-y-3">
                            <label className="text-xs font-semibold text-slate-300 font-mono">
                                {qualityLabel}
                            </label>

                            {/* MP3 Bitrate */}
                            <div className="space-y-1.5">
                                <div className="text-[11px] text-slate-400 font-mono">
                                    {mp3BitrateLabel} — <span className="text-cyan-400 font-bold">{mp3Bitrate}</span>
                                </div>
                                <div className="grid grid-cols-4 gap-1.5">
                                    {['128k', '192k', '256k', '320k'].map((rate) => {
                                        const isLocked = !hasProAccess && rate !== '128k';
                                        return (
                                            <button
                                                key={rate}
                                                onClick={() => isLocked ? onOpenPremium() : onUpdateMp3Bitrate(rate)}
                                                title={isLocked ? 'Qualidade alta é Pro' : undefined}
                                                className={`relative px-2 py-1.5 rounded text-[10px] font-mono font-semibold transition-all cursor-pointer border ${
                                                    isLocked
                                                        ? 'bg-slate-950/40 border-slate-800 text-slate-500 hover:border-amber-500/40 hover:text-amber-400'
                                                        : mp3Bitrate === rate
                                                            ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300'
                                                            : 'bg-slate-950/60 border-slate-800 text-slate-500 hover:border-slate-700'
                                                }`}
                                            >
                                                <span className="flex items-center justify-center gap-0.5">
                                                    {rate}
                                                    {isLocked && <Lock className="w-2.5 h-2.5 text-amber-400" />}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Opus Bitrate */}
                            <div className="space-y-1.5">
                                <div className="text-[11px] text-slate-400 font-mono flex items-center gap-1">
                                    {opusBitrateLabel} — <span className="text-emerald-400 font-bold">{opusBitrate}</span>
                                    {!hasProAccess && <Crown className="w-3 h-3 text-amber-400 ml-auto" />}
                                </div>
                                <div className="grid grid-cols-4 gap-1.5">
                                    {['64k', '96k', '128k', '192k'].map((rate) => {
                                        const isLocked = !hasProAccess;
                                        return (
                                            <button
                                                key={rate}
                                                onClick={() => isLocked ? onOpenPremium() : onUpdateOpusBitrate(rate)}
                                                title={isLocked ? 'Opus é Pro' : undefined}
                                                className={`relative px-2 py-1.5 rounded text-[10px] font-mono font-semibold transition-all cursor-pointer border ${
                                                    isLocked
                                                        ? 'bg-slate-950/40 border-slate-800 text-slate-500 hover:border-amber-500/40 hover:text-amber-400'
                                                        : opusBitrate === rate
                                                            ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                                                            : 'bg-slate-950/60 border-slate-800 text-slate-500 hover:border-slate-700'
                                                }`}
                                            >
                                                <span className="flex items-center justify-center gap-0.5">
                                                    {rate}
                                                    {isLocked && <Lock className="w-2.5 h-2.5 text-amber-400" />}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Ignorar sons do Windows (ícone only) — PRO */}
                            <div className="pt-2 border-t border-slate-800">
                                <button
                                    onClick={() => {
                                        if (!pycawAvailable) return;
                                        if (!hasProAccess) {
                                            onOpenPremium();
                                            return;
                                        }
                                        onUpdateIgnoreWindowsSounds(!ignoreWindowsSounds);
                                    }}
                                    disabled={!pycawAvailable}
                                    title={
                                        !pycawAvailable
                                            ? 'pycaw not available'
                                            : !hasProAccess
                                                ? 'Funcionalidade Pro'
                                                : ignoreWindowsSounds
                                                    ? '🔇 Windows sounds muted during recording'
                                                    : '🔊 Windows sounds enabled'
                                    }
                                    className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg transition-all border ${
                                        !pycawAvailable
                                            ? 'bg-slate-950/40 border-slate-800 text-slate-700 cursor-not-allowed'
                                            : !hasProAccess
                                                ? 'bg-amber-500/5 border-amber-500/20 text-amber-400/70 cursor-pointer hover:bg-amber-500/10 hover:text-amber-300'
                                                : ignoreWindowsSounds
                                                    ? 'bg-violet-500/20 border-violet-500/50 text-violet-300 cursor-pointer hover:bg-violet-500/30'
                                                    : 'bg-slate-950/60 border-slate-800 text-slate-500 hover:border-slate-700 cursor-pointer'
                                    }`}
                                >
                                    {ignoreWindowsSounds ? (
                                        <VolumeX className="w-4 h-4" />
                                    ) : (
                                        <Volume2 className="w-4 h-4" />
                                    )}
                                    {!hasProAccess && pycawAvailable && (
                                        <Lock className="w-3 h-3" />
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Section 3.5: Privacidade */}
                    <div className="space-y-3 pt-3 border-t border-slate-800">
                        <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5 font-mono">
                            <Settings className="w-3.5 h-3.5 text-emerald-400" />
                            {privacyLabel}
                        </label>

                        <label className="flex items-start gap-3 cursor-pointer group">
                            <input
                                type="checkbox"
                                checked={sendLogs}
                                onChange={(e) => onUpdateSendLogs(e.target.checked)}
                                className="mt-0.5 w-4 h-4 accent-emerald-500 cursor-pointer shrink-0"
                            />
                            <div className="flex-1">
                                <div className="text-xs font-semibold text-slate-200 group-hover:text-white transition-colors">
                                    {sendLogsLabel}
                                </div>
                                <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                                    {sendLogsHint}
                                </p>
                            </div>
                        </label>
                    </div>

                    {/* Section 4: Backend Connection */}
                    <div className="space-y-2 pt-3 border-t border-slate-800">
                        <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5 font-mono">
                            <Server className="w-3.5 h-3.5 text-amber-400" />
                            {backendConnectionLabel}
                        </label>
                        <div className="flex items-center gap-2">
                            <input
                                type="text"
                                value={serverUrlInput}
                                onChange={(e) => setServerUrlInput(e.target.value)}
                                placeholder="ws://127.0.0.1:8000/ws"
                                className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-200 focus:border-amber-500 focus:outline-none"
                            />
                            <button
                                onClick={() => onUpdateBackendUrl(serverUrlInput)}
                                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white border border-slate-700 cursor-pointer transition-colors"
                            >
                                {connectLabel}
                            </button>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-slate-400">
                            <span
                                className={`w-2 h-2 rounded-full ${
                                    backendStatus.connected ? 'bg-emerald-400' : 'bg-slate-600'
                                }`}
                            />
                            <span>
                                {backendStatus.connected ? connectedBackendLabel : offlineBackendLabel}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end px-5 py-4 border-t border-slate-800 bg-slate-950/40">
                    <button
                        onClick={onClose}
                        className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white transition-all cursor-pointer shadow-lg shadow-emerald-600/20"
                    >
                        {doneLabel}
                    </button>
                </div>
            </div>
        </div>
    );
};