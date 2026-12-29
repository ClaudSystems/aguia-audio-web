import React, { useState, useEffect } from 'react';
import { useAudioEngine } from './hooks/useAudioEngine';
import { Header } from './components/Header';
import { VuMeter } from './components/VuMeter';
import { RecorderConsole } from './components/RecorderConsole';
import { FolderSidebar } from './components/FolderSidebar';
import { TrackList } from './components/TrackList';
import { ActivePlayerBar } from './components/ActivePlayerBar';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import { HarmonizeModal } from './components/HarmonizeModal';
import { TrackEditorModal } from './components/TrackEditorModal';
import { CompressModal } from './components/CompressModal';
import { AudioSettingsModal } from './components/AudioSettingsModal';
import { Language } from './types';
import { getTranslation } from './i18n';
import { AlertCircle, ChevronDown, ChevronUp, Info, X } from 'lucide-react';
import { Footer } from './components/Footer';
import { EulaModal } from './components/EulaModal';
import { useEula } from './hooks/useEula';
import { BottomBanner } from './components/BottomBanner';
import { usePersistentSettings } from './hooks/usePersistentSettings';
import { usePremium } from './hooks/usePremium';
import { useTrial } from './hooks/useTrial';
import { useCortesGratis } from './hooks/useCortesGratis';
import { AvisoCortesGratis } from './components/AvisoCortesGratis';
import { PremiumModal } from './components/PremiumModal';
import { ProcessingOverlay } from './components/ProcessingOverlay';
import { SilenceConfigPanel } from './components/SilenceConfigPanel';
import { EqGraph } from './components/EqGraph';
import { EqPresets } from './components/EqPresets';
import { EqLockedCard } from './components/EqLockedCard';
import { useEq } from './hooks/useEq';
import { usePlaybackTelemetry } from './hooks/usePlaybackTelemetry';
import { usePlaybackEq, loadEqTarget, saveEqTarget, EqTarget } from './hooks/usePlaybackEq';
import { AppLoadingOverlay } from './components/AppLoadingOverlay';
import { ShutdownModal, ShutdownAction } from './components/ShutdownModal';
import { ShutdownOverlay } from './components/ShutdownOverlay';

export default function App() {
    const { showEula, isAccepted, acceptEula, declineEula } = useEula();
    const { settings, updateSettings } = usePersistentSettings();
    const { isPremium, showPremiumModal, activatePremium, openPremiumModal, closePremiumModal, license, deactivatePremium, isLoading: aLerPremium, refreshStatus } = usePremium();
    const { isTrialActive, daysRemaining, isLoading: aLerTeste } = useTrial();

    const [showSettingsModal, setShowSettingsModal] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [showHarmonize, setShowHarmonize] = useState(false);
    const [showEditor, setShowEditor] = useState(false);
    const [showCompress, setShowCompress] = useState(false);
    // Importar um áudio de outra pasta: depois de aparecer na lista, abre-se no leitor e no editor
    const importInputRef = React.useRef<HTMLInputElement>(null);
    const [importedName, setImportedName] = useState<string | null>(null);
    const [showTrackList, setShowTrackList] = useState<boolean>(() => {
        try { return localStorage.getItem('aguia.showTrackList.v1') !== 'off'; } catch { return true; }
    });
    const toggleTrackList = () => {
        setShowTrackList((prev) => {
            try { localStorage.setItem('aguia.showTrackList.v1', prev ? 'off' : 'on'); } catch { /* ignorar */ }
            return !prev;
        });
    };
    const [harmonizeNotice, setHarmonizeNotice] = useState<string | null>(null);
    const [trackToDelete, setTrackToDelete] = useState<{ id: string; filename: string } | null>(null);

    // ─── Shutdown ─────────────────────────────────────────────
    const [showShutdownModal, setShowShutdownModal] = useState(false);
    const [isShuttingDown, setIsShuttingDown] = useState(false);
    const [shutdownMode, setShutdownMode] = useState<'shutdown' | 'background'>('shutdown');

    const handleShutdownRequest = () => {
        setShowShutdownModal(true);
    };

    const handleShutdownConfirm = async (action: ShutdownAction) => {
        setShowShutdownModal(false);

        // ─── Fechar só a janela (backend continua) ────────────
        if (action === 'close_window') {
            setShutdownMode('background');

            // Tentar fechar a janela do browser
            try {
                window.close();
            } catch {
                console.log('[SHUTDOWN] Browser bloqueou window.close()');
            }

            // Se o browser bloqueou, mostrar overlay após 500ms
            setTimeout(() => {
                setIsShuttingDown(true);
            }, 500);
            return;
        }

        // ─── Desligar backend ──────────────────────────────────
        setShutdownMode('shutdown');
        setIsShuttingDown(true);

        try {
            await fetch('http://127.0.0.1:8000/api/shutdown', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action }),
            });
        } catch (err) {
            console.log('[SHUTDOWN] Backend fechou');
        }

        setTimeout(() => {
            setIsShuttingDown(false);
        }, 500);
    };

    const {
        recordingState,
        recordingMode,
        setRecordingMode,
        freeSplit,
        suspendAutoSplit,
        restoreAutoSplit,
        elapsedMs,
        currentTrackElapsedMs,
        silenceConfig,
        setSilenceConfig,
        inputGain,
        setInputGain,
        outputVolume,
        setOutputVolume,
        telemetry,
        tracks,
        allTracks,
        folders,
        activeFolder,
        setActiveFolder,
        selectedFolder,
        setSelectedFolder,
        lastRecording,
        audioDevices,
        selectedDeviceId,
        setSelectedDeviceId,
        errorMessage,
        audioNotice,
        dismissNotice,
        backendStatus,
        setBackendStatus,
        startRecording,
        pauseRecording,
        resumeRecording,
        splitTrackNow,
        stopRecording,
        timerMinutes,
        setRecordingTimer,
        rootDirectory,
        setRootDirectory,
        activePlaybackTrack,
        harmonizeFolder,
        clearHarmonize,
        editTrack,
        compressTrack,
        importAudio,
        editBusy,
        editResult,
        harmonizeEnabled,
        setHarmonizeEnabled,
        harmonizeProgress,
        harmonizeResult,
        isPlayingAudio,
        playbackTime,
        playbackDuration,
        playbackRate,
        playTrack,
        stopPlayback,
        seekPlayback,
        changePlaybackRate,
        isShuffleMode,
        repeatMode,
        repeatTimes,
        cycleRepeatMode,
        setRepeatTimes,
        playNextTrack,
        playPreviousTrack,
        toggleShuffleMode,
        renameTrack,
        deleteTrack,
        deleteAllTracks,
        createFolder,
        deleteFolder,
        changeTrackFolder,
        refreshAudioDevices,
        processingProgress,
        silenceCountdown,
        memoryInfo,
        changeAutoStopSilence,
        changeOutputFormat,
        changeMp3Bitrate,
        changeOpusBitrate,
        changeEnableSpectrum,
        ignoreWindowsSounds,
        setIgnoreWindowsSounds,
        pycawAvailable,
        audioSource,
        setAudioSource,
        audioSourceInfo,
        mixRatio,
        setMixRatio,
        micVolume,
        setMicVolume,
        wsRef,
        hasConnectedOnce,
    } = useAudioEngine(settings.rootDirectory);

    const eq = useEq(wsRef);

    useEffect(() => {
        if (!importedName) return;
        const track = allTracks.find((t) => t.filename === importedName);
        if (!track) return;
        setImportedName(null);
        if (activePlaybackTrack?.id !== track.id) playTrack(track);
        setShowEditor(true);
    }, [importedName, allTracks, activePlaybackTrack, playTrack]);

    const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        const name = await importAudio(file);
        if (name) setImportedName(name);
    };

    const language = settings.language as Language;
    const hasProAccess = isPremium || isTrialActive;
    const cortes = useCortesGratis({
        hasProAccess,
        planoPronto: !aLerPremium && !aLerTeste,
        recordingState,
        recordingMode,
        elapsedMs,
        doMotor: freeSplit,
        suspenderCortes: suspendAutoSplit,
        reporCortes: restoreAutoSplit,
        refrescarPlano: refreshStatus,
    });

    // EQ: o mesmo painel serve a entrada (gravacao) ou a reproducao
    const playbackEq = usePlaybackEq(wsRef, eq.eq, hasProAccess);
    const [eqTarget, setEqTargetState] = useState<EqTarget>(loadEqTarget);
    const setEqTarget = (target: EqTarget) => { setEqTargetState(target); saveEqTarget(target); };
    const activeEq = eqTarget === 'playback' ? playbackEq : eq;

    // Aviso curto (na barra do player) quando o corte/divisao termina
    useEffect(() => {
        if (!editResult) return;
        const msg = editResult.success
            ? `${getTranslation(language, 'edit_done')} ${(editResult.outputs || []).join(', ')}`
            : `${getTranslation(language, 'edit_error')}: ${editResult.error}`;
        setHarmonizeNotice(msg);
        const id = window.setTimeout(() => setHarmonizeNotice(null), 8000);
        return () => window.clearTimeout(id);
    }, [editResult, language]);

    // Aviso curto (na barra do player) quando a harmonizacao termina
    useEffect(() => {
        if (!harmonizeResult) return;
        const msg = harmonizeResult.success
            ? `${getTranslation(language, 'harm_done')} ${getTranslation(language, 'harm_target')}: ${harmonizeResult.target_lufs} LUFS | ${getTranslation(language, 'harm_changed')}: ${harmonizeResult.changed}`
            : `${getTranslation(language, 'harm_error')}: ${harmonizeResult.error}`;
        setHarmonizeNotice(msg);
        const id = window.setTimeout(() => setHarmonizeNotice(null), 8000);
        return () => window.clearTimeout(id);
    }, [harmonizeResult, language]);

    // VU: durante a gravacao mostra a entrada; sem gravar, mostra o que esta a tocar
    const playbackTelemetry = usePlaybackTelemetry(isPlayingAudio && recordingState === 'idle');
    const vuTelemetry = isPlayingAudio && recordingState === 'idle' ? playbackTelemetry : telemetry;

    const handleLanguageChange = (lang: Language) => {
        updateSettings({ language: lang });
    };

    const activeFolderName =
        folders.find((f) => f.name === activeFolder)?.name === 'main'
            ? getTranslation(language, 'main_folder')
            : activeFolder;

    const currentTrackIndex = activePlaybackTrack
        ? allTracks.findIndex((t) => t.id === activePlaybackTrack.id)
        : -1;

    const hasNextTrack = currentTrackIndex !== -1 && currentTrackIndex < allTracks.length - 1;
    const hasPreviousTrack = currentTrackIndex > 0;

    const showMpesa = true;
    const showEmola = true;

    return (
        <div className="min-h-screen bg-[#070a12] text-slate-100 flex flex-col selection:bg-emerald-500 selection:text-slate-950 font-sans pb-36">
            <input
                ref={importInputRef}
                type="file"
                accept="audio/*,.mp3,.wav,.ogg,.opus,.m4a,.aac,.flac,.webm,.wma"
                className="hidden"
                onChange={handleImportFile}
            />
            <EulaModal
                show={showEula}
                onAccept={acceptEula}
                onDecline={declineEula}
                title={getTranslation(language, 'eula_title')}
                acceptLabel={getTranslation(language, 'eula_accept')}
                declineLabel={getTranslation(language, 'eula_decline')}
                sendLogsLabel={getTranslation(language, 'eula_send_logs')}
                sendLogsHint={getTranslation(language, 'eula_send_logs_hint')}
                learnMoreLabel={getTranslation(language, 'learn_more')}
                learnMoreTitle={getTranslation(language, 'learn_more_title')}
                learnMoreWhatWeSend={getTranslation(language, 'learn_more_what_we_send')}
                learnMoreWhatWeDontSend={getTranslation(language, 'learn_more_what_we_dont_send')}
                learnMorePrivacy={getTranslation(language, 'learn_more_privacy')}
                closeLabel={getTranslation(language, 'close_player')}
            />

            {isAccepted && (
                <>
                    {/* Overlay de conexão ao backend */}
                    <AppLoadingOverlay
                        isVisible={!hasConnectedOnce}
                        language={language}
                        serverLabel={backendStatus.serverUrl}
                    />

                    <Header
                        language={language}
                        onLanguageChange={handleLanguageChange}
                        backendStatus={backendStatus}
                        onOpenSettings={() => setShowSettingsModal(true)}
                        trialDaysRemaining={daysRemaining}
                        isTrialActive={isTrialActive}
                        isPremium={isPremium}
                        onOpenPremium={openPremiumModal}
                        onShutdown={handleShutdownRequest}
                        storeUrl={license?.store_url}
                    />

                    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
                        {errorMessage && (
                            <div className="bg-rose-950/60 border border-rose-600/50 rounded-xl p-4 text-xs sm:text-sm text-rose-200 flex items-center justify-between gap-3 shadow-lg">
                                <div className="flex items-center gap-2.5">
                                    <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                                    <span>{errorMessage}</span>
                                </div>
                                <button
                                    onClick={() => startRecording()}
                                    className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shrink-0 cursor-pointer"
                                >
                                    {getTranslation(language, 'try_again')}
                                </button>
                            </div>
                        )}

                        {audioNotice && audioNotice.level !== 'clear' && (
                            <div
                                className={`rounded-xl p-3 text-xs sm:text-sm flex items-center justify-between gap-3 shadow-lg border ${
                                    audioNotice.level === 'warning'
                                        ? 'bg-amber-950/60 border-amber-600/50 text-amber-200'
                                        : 'bg-sky-950/60 border-sky-600/50 text-sky-200'
                                }`}
                            >
                                <div className="flex items-center gap-2.5">
                                    {audioNotice.level === 'warning'
                                        ? <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
                                        : <Info className="w-5 h-5 text-sky-400 shrink-0" />}
                                    <span>{audioNotice.message}</span>
                                </div>
                                <button
                                    onClick={dismissNotice}
                                    className="p-1 rounded-lg hover:bg-white/10 shrink-0 cursor-pointer"
                                    aria-label="Fechar"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        )}

                        {cortes.visivel && (
                            <AvisoCortesGratis
                                fim={cortes.fase === 'fim'}
                                texto={getTranslation(language, cortes.fase === 'fim'
                                    ? (cortes.inteira ? 'free_split_end_whole' : 'free_split_end')
                                    : (cortes.inteira ? 'free_split_soon_whole' : 'free_split_soon'))}
                                botao={getTranslation(language, 'free_split_button')}
                                fecharLabel={getTranslation(language, 'close_player')}
                                onOpenPremium={openPremiumModal}
                                onFechar={cortes.fechar}
                            />
                        )}

                        {memoryInfo && memoryInfo.available_gb > 0 && memoryInfo.available_gb < 2 && (
                            <div className="bg-amber-950/60 border border-amber-600/50 rounded-xl p-3 text-xs text-amber-200 flex items-center gap-2 shadow-lg">
                                <span className="text-base">⚠️</span>
                                <span>
                                    RAM baixa: <strong className="font-mono">{memoryInfo.available_gb.toFixed(1)} GB</strong> disponível.
                                    Recomendamos gravações curtas.
                                </span>
                            </div>
                        )}

                        {/* Linha 1: Recorder + Silence (esquerda) | VuMeter + FolderSidebar (direita) */}
                        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                            {/* Coluna esquerda: Recorder + Silence Settings */}
                            <div className="lg:col-span-7 space-y-2">
                                <RecorderConsole
                                    recordingState={recordingState}
                                    recordingMode={recordingMode}
                                    onModeChange={setRecordingMode}
                                    elapsedMs={elapsedMs}
                                    currentTrackElapsedMs={currentTrackElapsedMs}
                                    activeFolderName={activeFolderName}
                                    onStart={startRecording}
                                    onStop={stopRecording}
                                    onPause={pauseRecording}
                                    onResume={resumeRecording}
                                    onSplitNow={splitTrackNow}
                                    startLabel={getTranslation(language, 'start_recording')}
                                    stopLabel={getTranslation(language, 'stop_recording')}
                                    pauseLabel={getTranslation(language, 'pause')}
                                    resumeLabel={getTranslation(language, 'resume')}
                                    splitLabel={getTranslation(language, 'split_now')}
                                    splitTooltip={getTranslation(language, 'split_tooltip')}
                                    continuousModeLabel={getTranslation(language, 'continuous_mode')}
                                    autoSplitModeLabel={getTranslation(language, 'auto_split_mode')}
                                    continuousDesc={getTranslation(language, 'continuous_desc')}
                                    autoSplitDesc={hasProAccess
                                        ? getTranslation(language, 'auto_split_desc')
                                        : `${getTranslation(language, 'auto_split_desc')} (${getTranslation(language, 'free_split_hint')})`}
                                    splitLimitReached={cortes.fase === 'fim' && recordingState !== 'idle'}
                                    onSetTimer={setRecordingTimer}
                                    timerMinutes={timerMinutes}
                                    onOpenPremium={openPremiumModal}
                                    destinationLabel={getTranslation(language, 'destination_label')}
                                    totalRecordingTime={getTranslation(language, 'total_recording_time')}
                                    recIndicator={getTranslation(language, 'rec_indicator')}
                                    pausedIndicator={getTranslation(language, 'paused_indicator')}
                                    currentTrackLabel={getTranslation(language, 'current_track')}
                                    noTimerLabel={getTranslation(language, 'no_timer')}
                                    timerTitle={getTranslation(language, 'timer_label')}
                                    rootDirectory={rootDirectory}
                                    isProcessing={processingProgress !== null}
                                    silenceCountdown={silenceCountdown}
                                    autoStopSilenceSeconds={settings.autoStopSilenceSeconds || 0}
                                />

                                <SilenceConfigPanel
                                    config={silenceConfig}
                                    onUpdateConfig={(cfg) => setSilenceConfig((prev) => ({ ...prev, ...cfg }))}
                                    language={language}
                                    autoStopSilenceSeconds={settings.autoStopSilenceSeconds || 0}
                                    onUpdateAutoStop={(seconds) => {
                                        updateSettings({ autoStopSilenceSeconds: seconds });
                                        changeAutoStopSilence(seconds);
                                    }}
                                    title={getTranslation(language, 'silence_settings')}
                                    thresholdLabel={getTranslation(language, 'silence_threshold')}
                                    durationLabel={getTranslation(language, 'silence_duration')}
                                    minTrackDurationLabel={getTranslation(language, 'min_track_duration')}
                                    presetsLabel={getTranslation(language, 'presets')}
                                    hasProAccess={hasProAccess}
                                    onOpenPremium={openPremiumModal}
                                    unlockProLabel={getTranslation(language, 'unlock_pro')}
                                    buyProLabel={getTranslation(language, 'buy_pro')}
                                    preset1Name={getTranslation(language, 'preset1_name')}
                                    preset1Desc={getTranslation(language, 'preset1_desc')}
                                    preset2Name={getTranslation(language, 'preset2_name')}
                                    preset2Desc={getTranslation(language, 'preset2_desc')}
                                    preset3Name={getTranslation(language, 'preset3_name')}
                                    preset3Desc={getTranslation(language, 'preset3_desc')}
                                    autoStopTitle={getTranslation(language, 'auto_stop_title')}
                                    autoStopActiveLabel={getTranslation(language, 'auto_stop_active')}
                                    autoStopInactiveLabel={getTranslation(language, 'auto_stop_inactive')}
                                    autoStopSecondsLabel={getTranslation(language, 'auto_stop_seconds')}
                                    autoStopHintContinuous={getTranslation(language, 'auto_stop_hint_continuous')}
                                    autoStopHintSplit={getTranslation(language, 'auto_stop_hint_split')}
                                    smartCutActiveLabel={getTranslation(language, 'smart_cut_active')}
                                    smartCutInactiveLabel={getTranslation(language, 'smart_cut_inactive')}
                                    smartCutCutsAfterLabel={getTranslation(language, 'smart_cut_cuts_after')}
                                    smartCutOfSilenceLabel={getTranslation(language, 'smart_cut_of_silence')}
                                />

                                <FolderSidebar
                                    folders={folders}
                                    activeFolder={activeFolder}
                                    selectedFolder={selectedFolder}
                                    totalTrackCount={allTracks.length}
                                    onSelectFolder={setSelectedFolder}
                                    onSetActiveFolder={setActiveFolder}
                                    onCreateFolder={createFolder}
                                    onDeleteFolder={deleteFolder}
                                    foldersLabel={getTranslation(language, 'folders')}
                                    newFolderLabel={getTranslation(language, 'new_folder')}
                                    folderPlaceholder={getTranslation(language, 'folder_name')}
                                    allTracksLabel={getTranslation(language, 'all_tracks')}
                                    activeTargetLabel={getTranslation(language, 'active')}
                                    setActiveLabel={getTranslation(language, 'use')}
                                    rootDirectory={rootDirectory}
                                    deleteFolderLabel={getTranslation(language, 'delete_folder')}
                                    deleteFolderConfirmTitle={getTranslation(language, 'delete_folder_title')}
                                    deleteFolderConfirmMsg={getTranslation(language, 'delete_folder_msg')}
                                    cancelLabel={getTranslation(language, 'cancel')}
                                    confirmLabel={getTranslation(language, 'confirm')}
                                    hideFoldersLabel={getTranslation(language, 'hide_folders')}
                                    showFoldersLabel={getTranslation(language, 'show_folders')}
                                />
                            </div>

                            {/* Coluna direita: VuMeter + EQ Graph + EQ Presets */}
                            <div className="lg:col-span-5 space-y-2">
                                <VuMeter
                                    telemetry={vuTelemetry}
                                    inputGain={inputGain}
                                    onGainChange={setInputGain}
                                    outputVolume={outputVolume}
                                    onVolumeChange={setOutputVolume}
                                    inputLabel={getTranslation(language, 'input_volume')}
                                    outputLabel={getTranslation(language, 'output_volume')}
                                    saturationLabel={getTranslation(language, 'saturation')}
                                    precisionVuLabel={getTranslation(language, 'precision_vu')}
                                    inputGainTooltip={getTranslation(language, 'input_gain_tooltip')}
                                    outputVolumeTooltip={getTranslation(language, 'output_volume_tooltip')}
                                    normalLabel={getTranslation(language, 'normal')}
                                    muteLabel={getTranslation(language, 'mute')}
                                    maxLabel={getTranslation(language, 'max')}
                                    enableSpectrum={settings.enableSpectrum}
                                    onToggleSpectrum={(enabled) => {
                                        updateSettings({ enableSpectrum: enabled });
                                        changeEnableSpectrum(enabled);
                                    }}
                                />

                                {/* EQ bloqueado para Free (só Pro/Trial) */}
                                {hasProAccess ? (
                                    <>
                                        <div className="flex items-center gap-2 mb-2">
                                            <button
                                                type="button"
                                                onClick={() => setEqTarget('input')}
                                                className={`px-3 py-1 rounded-lg text-xs font-semibold border ${eqTarget === 'input' ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300' : 'border-slate-600 text-slate-400'}`}
                                            >
                                                {getTranslation(language, 'eq_target_input')}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setEqTarget('playback')}
                                                className={`px-3 py-1 rounded-lg text-xs font-semibold border ${eqTarget === 'playback' ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300' : 'border-slate-600 text-slate-400'}`}
                                            >
                                                {getTranslation(language, 'eq_target_playback')}
                                            </button>
                                            <span className="text-[11px] text-slate-500">
                                                {getTranslation(language, 'eq_target_hint')}
                                            </span>
                                        </div>
                                        <EqGraph
                                            eq={activeEq.eq}
                                            onGainChange={activeEq.setGain}
                                            onToggleEnabled={activeEq.setEnabled}
                                            onReset={activeEq.reset}
                                            title={getTranslation(language, 'eq_title')}
                                            enabledLabel={getTranslation(language, 'eq_enabled')}
                                            disabledLabel={getTranslation(language, 'eq_disabled')}
                                            resetLabel={getTranslation(language, 'eq_reset')}
                                            tooltipFormat={(freq, gain) =>
                                                getTranslation(language, 'eq_tooltip_format')
                                                    .replace('{freq}', freq >= 1000 ? `${(freq / 1000).toFixed(0)}k` : `${freq}`)
                                                    .replace('{gain}', `${gain > 0 ? '+' : ''}${gain.toFixed(1)}`)
                                            }
                                        />

                                        <EqPresets
                                            eq={activeEq.eq}
                                            onApplyPreset={activeEq.applyPreset}
                                            onSaveCustom={activeEq.saveCustomPreset}
                                            onDeleteCustom={activeEq.deleteCustomPreset}
                                            title={getTranslation(language, 'eq_presets_title')}
                                            saveLabel={getTranslation(language, 'eq_save_preset')}
                                            deleteLabel={getTranslation(language, 'eq_delete_preset')}
                                            customLabel={getTranslation(language, 'eq_custom_presets')}
                                            namePlaceholder={getTranslation(language, 'eq_preset_name')}
                                            maxReachedLabel={getTranslation(language, 'eq_max_reached')}
                                        />
                                    </>
                                ) : (
                                    <EqLockedCard
                                        title={getTranslation(language, 'eq_title')}
                                        unlockLabel={getTranslation(language, 'unlock_pro')}
                                        buyLabel={getTranslation(language, 'buy_pro')}
                                        onOpenPremium={openPremiumModal}
                                    />
                                )}
                            </div>
                        </section>

                        {/* Linha 2: TrackList full width */}
                        <section>
                            <button
                                type="button"
                                onClick={toggleTrackList}
                                className="mb-2 flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-600 text-slate-300 hover:bg-slate-800 cursor-pointer"
                                title={getTranslation(language, showTrackList ? 'tracklist_hide' : 'tracklist_show')}
                            >
                                {showTrackList ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                <span>{getTranslation(language, showTrackList ? 'tracklist_hide' : 'tracklist_show')}</span>
                                {!showTrackList && <span className="text-slate-500 font-mono">({tracks.length})</span>}
                            </button>
                            {showTrackList && (
                            <TrackList
                                tracks={tracks}
                                folders={folders}
                                currentTrack={activePlaybackTrack}
                                isPlayingAudio={isPlayingAudio}
                                onPlay={playTrack}
                                onDelete={(id) => {
                                    // Pede confirmação, como o botão do leitor (apagar é definitivo).
                                    const t = allTracks.find((x) => x.id === id);
                                    if (t) setTrackToDelete({ id, filename: t.filename });
                                }}
                                onRename={renameTrack}
                                onChangeFolder={changeTrackFolder}
                                onDeleteAll={() => setShowDeleteModal(true)}
                                onImport={() => importInputRef.current?.click()}
                                importLabel={getTranslation(language, 'import_audio')}
                                importTitle={getTranslation(language, 'import_audio_title')}
                                lastRecording={lastRecording}
                                title={getTranslation(language, 'recordings')}
                                noRecordingsLabel={getTranslation(language, 'no_recordings')}
                                noRecordingsDesc={getTranslation(language, 'no_recordings_desc')}
                                searchPlaceholder={getTranslation(language, 'search_placeholder')}
                                deleteAllLabel={getTranslation(language, 'delete_all')}
                                lastTrackLabel={getTranslation(language, 'last_recorded_track')}
                                listenLabel={getTranslation(language, 'listen')}
                                pauseLabel={getTranslation(language, 'pause_playback')}
                                playLabel={getTranslation(language, 'play')}
                                newestLabel={getTranslation(language, 'newest_label')}
                                oldestLabel={getTranslation(language, 'oldest_label')}
                                longestLabel={getTranslation(language, 'longest_label')}
                                nameLabel={getTranslation(language, 'name_sort_label')}
                                mainFolderLabel={getTranslation(language, 'main_folder_name')}
                                deleteAllTitle={getTranslation(language, 'delete_all_title')}
                                renameTitle={getTranslation(language, 'rename_title')}
                                downloadTitle={getTranslation(language, 'download_title')}
                                deleteTitle={getTranslation(language, 'delete_title')}
                                moveFolderTitle={getTranslation(language, 'move_folder_title')}
                                allSizesLabel={getTranslation(language, 'all_sizes')}
                                smallSizeLabel="< 1 MB"
                                mediumSizeLabel="1 - 10 MB"
                                largeSizeLabel="> 10 MB"
                                largestSizeLabel={getTranslation(language, 'largest_size')}
                            />
                            )}
                        </section>
                    </main>

                    <TrackEditorModal
                        show={showEditor && !!activePlaybackTrack}
                        onClose={() => setShowEditor(false)}
                        filename={activePlaybackTrack?.filename ?? ''}
                        duration={playbackDuration}
                        currentTime={playbackTime}
                        isPlaying={isPlayingAudio}
                        onSeek={seekPlayback}
                        onTogglePlay={() => { if (activePlaybackTrack) playTrack(activePlaybackTrack); }}
                        busy={editBusy}
                        onRun={({ op, at, end, deleteOriginal }) => {
                            if (!activePlaybackTrack) return;
                            const params = {
                                filename: activePlaybackTrack.filename,
                                folder: activePlaybackTrack.path,
                                op, at, end, deleteOriginal,
                            };
                            setShowEditor(false);
                            if (deleteOriginal) {
                                stopPlayback();  // liberta o ficheiro antes de o apagar
                                window.setTimeout(() => editTrack(params), 400);
                            } else {
                                editTrack(params);
                            }
                        }}
                        t={(key) => getTranslation(language, key as any)}
                    />

                    <CompressModal
                        show={showCompress && !!activePlaybackTrack}
                        onClose={() => setShowCompress(false)}
                        filename={activePlaybackTrack?.filename ?? ''}
                        sizeBytes={activePlaybackTrack?.size ?? 0}
                        duration={playbackDuration}
                        hasProAccess={hasProAccess}
                        onOpenPremium={openPremiumModal}
                        busy={editBusy}
                        onRun={({ format, kbps, deleteOriginal }) => {
                            if (!activePlaybackTrack) return;
                            const params = { filename: activePlaybackTrack.filename, folder: activePlaybackTrack.path, format, kbps, deleteOriginal };
                            setShowCompress(false);
                            if (deleteOriginal) {
                                stopPlayback();  // liberta o ficheiro antes de o apagar
                                window.setTimeout(() => compressTrack(params), 400);
                            } else {
                                compressTrack(params);
                            }
                        }}
                        t={(key) => getTranslation(language, key as any)}
                    />

                    <HarmonizeModal
                        show={showHarmonize}
                        onClose={() => setShowHarmonize(false)}
                        folderName={activePlaybackTrack?.path ?? 'main'}
                        trackCount={allTracks.filter((t) => t.path === (activePlaybackTrack?.path ?? 'main')).length}
                        hasStoredGains={allTracks.some((t) => t.path === (activePlaybackTrack?.path ?? 'main') && t.gainDb != null)}
                        enabled={harmonizeEnabled}
                        onToggleEnabled={setHarmonizeEnabled}
                        progress={harmonizeProgress}
                        result={harmonizeResult}
                        onRun={(mode) => {
                            harmonizeFolder(activePlaybackTrack?.path ?? 'main', mode);
                            setShowHarmonize(false);
                        }}
                        onClear={() => clearHarmonize(activePlaybackTrack?.path ?? 'main')}
                        t={(key) => getTranslation(language, key as any)}
                    />

                    <ActivePlayerBar
                        track={activePlaybackTrack}
                        isPlaying={isPlayingAudio}
                        playbackTime={playbackTime}
                        playbackDuration={playbackDuration}
                        playbackRate={playbackRate}
                        outputVolume={outputVolume}
                        isShuffleMode={isShuffleMode}
                        repeatMode={repeatMode}
                        repeatTimes={repeatTimes}
                        onCycleRepeat={cycleRepeatMode}
                        onChangeRepeatTimes={setRepeatTimes}
                        repeatLabels={{
                            off: getTranslation(language, 'repeat_mode_off'),
                            once: getTranslation(language, 'repeat_mode_once'),
                            times: getTranslation(language, 'repeat_mode_times'),
                            all: getTranslation(language, 'repeat_mode_all'),
                            one: getTranslation(language, 'repeat_mode_one'),
                            hint: getTranslation(language, 'repeat_click_hint'),
                        }}
                        hasNextTrack={hasNextTrack || isShuffleMode}
                        hasPreviousTrack={hasPreviousTrack || isShuffleMode}
                        onTogglePlay={() => {
                            if (activePlaybackTrack) playTrack(activePlaybackTrack);
                        }}
                        onStop={stopPlayback}
                        onSeek={seekPlayback}
                        onChangeRate={changePlaybackRate}
                        onChangeVolume={setOutputVolume}
                        onClose={stopPlayback}
                        onHarmonize={() => setShowHarmonize(true)}
                        onEdit={() => setShowEditor(true)}
                        editLabel={getTranslation(language, 'edit_button')}
                        onCompress={() => setShowCompress(true)}
                        compressLabel={getTranslation(language, 'compress_button')}
                        harmonizeEditingLabel={getTranslation(language, 'edit_working')}
                        harmonizeLabel={getTranslation(language, 'harm_button')}
                        harmonizeProgress={harmonizeProgress ?? (editBusy ? { phase: 'editing', current: 0, total: 0, filename: activePlaybackTrack?.filename ?? '' } : null)}
                        harmonizeNotice={harmonizeNotice}
                        harmonizeMeasuringLabel={getTranslation(language, 'harm_measuring')}
                        harmonizeRewritingLabel={getTranslation(language, 'harm_rewriting')}
                        onDelete={() => {
                            if (activePlaybackTrack) {
                                setTrackToDelete({ id: activePlaybackTrack.id, filename: activePlaybackTrack.filename });
                            }
                        }}
                        onNextTrack={playNextTrack}
                        onPreviousTrack={playPreviousTrack}
                        onToggleShuffle={toggleShuffleMode}
                        shuffleOnLabel={getTranslation(language, 'shuffle_on')}
                        shuffleOffLabel={getTranslation(language, 'shuffle_off')}
                        previousTrackLabel={getTranslation(language, 'previous_track')}
                        nextTrackLabel={getTranslation(language, 'next_track')}
                        pauseLabel={getTranslation(language, 'pause_playback')}
                        playLabel={getTranslation(language, 'play')}
                        stopPlaybackLabel={getTranslation(language, 'stop_playback')}
                        downloadLabel={getTranslation(language, 'download')}
                        closePlayerLabel={getTranslation(language, 'close_player')}
                        deleteTrackLabel={getTranslation(language, 'delete_current_track')}
                    />

                    <DeleteConfirmModal
                        show={showDeleteModal}
                        onCancel={() => setShowDeleteModal(false)}
                        onConfirm={() => {
                            deleteAllTracks();
                            setShowDeleteModal(false);
                        }}
                        title={getTranslation(language, 'confirm_delete_title')}
                        message={getTranslation(language, 'confirm_delete_msg')}
                        warning={getTranslation(language, 'confirm_delete_warning')}
                        cancelLabel={getTranslation(language, 'cancel')}
                        confirmLabel={getTranslation(language, 'confirm')}
                    />

                    <DeleteConfirmModal
                        show={trackToDelete !== null}
                        onCancel={() => setTrackToDelete(null)}
                        onConfirm={() => {
                            if (trackToDelete) deleteTrack(trackToDelete.id);
                            setTrackToDelete(null);
                        }}
                        title={getTranslation(language, 'delete_track_title')}
                        message={getTranslation(language, 'delete_track_msg').replace('{name}', trackToDelete?.filename ?? '')}
                        warning={getTranslation(language, 'delete_track_warning')}
                        cancelLabel={getTranslation(language, 'cancel')}
                        confirmLabel={getTranslation(language, 'delete_title')}
                    />

                    <AudioSettingsModal
                        show={showSettingsModal}
                        onClose={() => setShowSettingsModal(false)}
                        audioDevices={audioDevices}
                        selectedDeviceId={selectedDeviceId}
                        onDeviceChange={setSelectedDeviceId}
                        onRefreshDevices={refreshAudioDevices}
                        backendStatus={backendStatus}
                        onUpdateBackendUrl={(url) => setBackendStatus((prev) => ({ ...prev, serverUrl: url }))}
                        rootDirectory={rootDirectory}
                        onSetRootDirectory={(dir) => {
                            setRootDirectory(dir);
                            updateSettings({ rootDirectory: dir });
                        }}
                        title={getTranslation(language, 'audio_settings_title')}
                        subtitle={getTranslation(language, 'audio_settings_subtitle')}
                        captureDeviceLabel={getTranslation(language, 'capture_device')}
                        refreshListLabel={getTranslation(language, 'refresh_list')}
                        systemAudioLabel={getTranslation(language, 'system_audio')}
                        inputDeviceLabel={getTranslation(language, 'input_device')}
                        captureHintLabel={getTranslation(language, 'capture_hint')}
                        rootFolderLabel={getTranslation(language, 'root_folder')}
                        saveLabel={getTranslation(language, 'save')}
                        currentLabel={getTranslation(language, 'current')}
                        resolutionCodecLabel={getTranslation(language, 'resolution_codec')}
                        sampleRateLabel={getTranslation(language, 'sample_rate')}
                        sampleRateValueLabel={getTranslation(language, 'sample_rate_value')}
                        outputFormatLabel={getTranslation(language, 'output_format')}
                        formatValueLabel={getTranslation(language, 'format_value')}
                        outputFormat={settings.outputFormat || 'mp3'}
                        onUpdateOutputFormat={(format) => {
                            updateSettings({ outputFormat: format });
                            changeOutputFormat(format);
                        }}
                        formatMp3Label="MP3"
                        formatOpusLabel="Opus"
                        formatBothLabel="Both"
                        formatHintLabel={getTranslation(language, 'output_format_hint')}
                        mp3Bitrate={settings.mp3Bitrate || '192k'}
                        onUpdateMp3Bitrate={(bitrate) => {
                            updateSettings({ mp3Bitrate: bitrate });
                            changeMp3Bitrate(bitrate);
                        }}
                        opusBitrate={settings.opusBitrate || '96k'}
                        onUpdateOpusBitrate={(bitrate) => {
                            updateSettings({ opusBitrate: bitrate });
                            changeOpusBitrate(bitrate);
                        }}
                        qualityLabel={getTranslation(language, 'audio_quality')}
                        mp3BitrateLabel={getTranslation(language, 'mp3_bitrate')}
                        opusBitrateLabel={getTranslation(language, 'opus_bitrate')}
                        ignoreWindowsSounds={ignoreWindowsSounds}
                        onUpdateIgnoreWindowsSounds={setIgnoreWindowsSounds}
                        pycawAvailable={pycawAvailable}
                        audioSource={audioSource}
                        onUpdateAudioSource={setAudioSource}
                        audioSourceInfo={audioSourceInfo}
                        mixRatio={mixRatio}
                        onUpdateMixRatio={setMixRatio}
                        micVolume={micVolume}
                        onUpdateMicVolume={setMicVolume}
                        audioSourceLabel={getTranslation(language, 'audio_source_label')}
                        audioSourceSystemLabel={getTranslation(language, 'audio_source_system')}
                        audioSourceMicLabel={getTranslation(language, 'audio_source_mic')}
                        audioSourceMixedLabel={getTranslation(language, 'audio_source_mixed')}
                        audioSourceDeviceLabel={getTranslation(language, 'audio_source_device')}
                        mixBalanceLabel={getTranslation(language, 'mix_balance')}
                        micVolumeLabel={getTranslation(language, 'mic_volume')}
                        sendLogs={settings.sendLogs ?? true}
                        onUpdateSendLogs={(enabled) => {
                            updateSettings({ sendLogs: enabled });
                            if (wsRef.current?.readyState === WebSocket.OPEN) {
                                wsRef.current.send(JSON.stringify({
                                    action: 'set_send_logs',
                                    enabled,
                                }));
                            }
                        }}
                        privacyLabel={getTranslation(language, 'privacy_label')}
                        sendLogsLabel={getTranslation(language, 'send_logs')}
                        sendLogsHint={getTranslation(language, 'send_logs_hint')}
                        hasProAccess={hasProAccess}
                        onOpenPremium={openPremiumModal}
                        backendConnectionLabel={getTranslation(language, 'backend_connection')}
                        connectLabel={getTranslation(language, 'connect')}
                        connectedBackendLabel={getTranslation(language, 'connected_backend')}
                        offlineBackendLabel={getTranslation(language, 'offline_backend')}
                        doneLabel={getTranslation(language, 'done')}
                    />

                    <ProcessingOverlay
                        progress={processingProgress}
                        language={language}
                    />

                    <Footer />
                </>
            )}

            <BottomBanner
                isPremium={isPremium}
                advertisingLabel={getTranslation(language, 'advertising')}
            />

            <PremiumModal
                show={showPremiumModal}
                onClose={closePremiumModal}
                onActivate={activatePremium}
                license={license}
                onDeactivate={deactivatePremium}
                language={language}
                title={getTranslation(language, 'premium_title')}
                activateLabel={getTranslation(language, 'premium_activate')}
                closeLabel={getTranslation(language, 'close_player')}
                licensePlaceholder="AGUIA-XXXX-XXXX-XXXX-XXXX"
                lifetimeLabel={getTranslation(language, 'lifetime_license')}
                oneTimePaymentLabel={getTranslation(language, 'one_time_payment')}
                buyProLabel={getTranslation(language, 'buy_pro')}
                haveLicenseLabel={getTranslation(language, 'have_license')}
                activatingLabel={getTranslation(language, 'activating')}
                licenseActivatedLabel={getTranslation(language, 'license_activated')}
                licenseInvalidLabel={getTranslation(language, 'license_invalid')}
                licenseErrorLabel={getTranslation(language, 'license_error')}
                insertLicenseLabel={getTranslation(language, 'insert_license')}
                benefitCortes={getTranslation(language, 'benefit_auto_split')}
                benefit1={getTranslation(language, 'benefit1')}
                benefit2={getTranslation(language, 'benefit2')}
                benefit3={getTranslation(language, 'benefit3')}
                benefit4={getTranslation(language, 'benefit4')}
                mpesaTitle={getTranslation(language, 'mpesa_title')}
                mpesaInfo={getTranslation(language, 'mpesa_info')}
                showMpesa={showMpesa}
                emolaTitle={getTranslation(language, 'emola_title')}
                emolaInfo={getTranslation(language, 'emola_info')}
                showEmola={showEmola}
            />

            {/* Shutdown modal + overlay */}
            <ShutdownModal
                show={showShutdownModal}
                isRecording={recordingState === 'recording' || recordingState === 'paused'}
                onCancel={() => setShowShutdownModal(false)}
                onConfirm={handleShutdownConfirm}
                language={language}
            />

            {isShuttingDown && <ShutdownOverlay language={language} mode={shutdownMode} />}
        </div>
    );
}