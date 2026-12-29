import { useState, useRef, useEffect, useCallback } from 'react';
import {
    Track,
    Folder,
    SilenceConfig,
    RecordingState,
    RecordingMode,
    AudioTelemetry,
    BackendStatus,
    AudioDevice,
    ProcessingProgress,
    SilenceCountdown,
    MemoryInfo,
    RepeatMode,
    AudioNotice,
} from '../types';
import { telemetryService } from '../services/telemetryService';
import * as fx from '../services/playbackFx';
import type { CortesGratis } from '../utils/cortesGratis';

const WS_URL = 'ws://127.0.0.1:8000/ws';
const API_URL = 'http://127.0.0.1:8000';

// Modo browser (sem motor, site recorder.kwanga.cc): as faixas vêm da pasta escolhida no browser.
const silenceMessage = (c: SilenceConfig) => ({
    action: 'set_silence_config',
    threshold_db: c.thresholdDb,
    min_silence: c.minSilenceDuration,
    min_track: c.minTrackDuration,
});

const urlNavegador = (nome: string): string | undefined =>
    (window as unknown as { __aguiaUrlAudio?: (n: string) => string | undefined }).__aguiaUrlAudio?.(nome);

export function useAudioEngine(rootDirectoryParam: string = '') {
    const [recordingState, setRecordingState] = useState<RecordingState>('idle');
    const [recordingMode, setRecordingMode] = useState<RecordingMode>('auto_split');
    const [elapsedMs, setElapsedMs] = useState<number>(0);
    const [currentTrackElapsedMs, setCurrentTrackElapsedMs] = useState<number>(0);
    const [sessionTrackCount, setSessionTrackCount] = useState<number>(0);
    const [timerMinutes, setTimerMinutes] = useState<number>(0);
    const [rootDirectory, setRootDirectory] = useState<string>(rootDirectoryParam);

    // Configuração do corte por silêncio: guardada no browser e enviada ao motor
    // (antes só mudava o ecrã; o motor cortava sempre com os seus valores fixos).
    const [silenceConfig, setSilenceConfig] = useState<SilenceConfig>(() => {
        const base: SilenceConfig = { thresholdDb: -42, minSilenceDuration: 1.8, minTrackDuration: 5 };
        try {
            const g = JSON.parse(localStorage.getItem('aguia.silence.v1') || 'null');
            if (g && typeof g === 'object') {
                for (const k of Object.keys(base) as (keyof SilenceConfig)[]) {
                    if (typeof g[k] === 'number' && Number.isFinite(g[k])) base[k] = g[k];
                }
            }
        } catch { /* ignorar */ }
        return base;
    });
    const silenceConfigRef = useRef(silenceConfig);
    useEffect(() => {
        silenceConfigRef.current = silenceConfig;
        try { localStorage.setItem('aguia.silence.v1', JSON.stringify(silenceConfig)); } catch { /* ignorar */ }
        const ws = wsRef.current;
        if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(silenceMessage(silenceConfig)));
    }, [silenceConfig]);
    const [ignoreWindowsSounds, setIgnoreWindowsSoundsState] = useState<boolean>(false);
    const [pycawAvailable, setPycawAvailable] = useState<boolean>(false);
    // ─── Fonte de áudio ─────────────────────────────────────
    const [audioSource, setAudioSourceState] = useState<string>('system');
    const [audioSourceInfo, setAudioSourceInfo] = useState<any>(null);
    const [mixRatio, setMixRatioState] = useState<number>(0.5);
    const [micVolume, setMicVolumeState] = useState<number>(1.0);

    const [inputGain, setInputGain] = useState<number>(0.8);
    const [outputVolume, setOutputVolume] = useState<number>(0.85);

    const [telemetry, setTelemetry] = useState<AudioTelemetry>({
        db: -60,
        peakDb: -60,
        leftDb: -60,
        rightDb: -60,
        isSilence: false,
        silenceProgress: 0,
        isClipping: false,
    });

    const [tracks, setTracks] = useState<Track[]>([]);
    const [folders, setFolders] = useState<Folder[]>([{ name: 'main', path: 'main', track_count: 0 }]);
    const [activeFolder, setActiveFolder] = useState<string>('main');
    const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
    const [lastRecording, setLastRecording] = useState<Track | null>(null);

    const [audioDevices, setAudioDevices] = useState<AudioDevice[]>([]);
    const [selectedDeviceId, setSelectedDeviceId] = useState<string>('default');
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [audioNotice, setAudioNotice] = useState<AudioNotice | null>(null);
    // Cortes grátis desta gravação, contados pelo motor (null: motor que não conhece o limite).
    const [freeSplit, setFreeSplit] = useState<CortesGratis | null>(null);
    const reporCortesRef = useRef<boolean>(false);
    const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const dismissNotice = useCallback(() => {
        if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
        setAudioNotice(null);
    }, []);

    const [backendStatus, setBackendStatus] = useState<BackendStatus>({
        connected: false,
        type: 'browser',
        serverUrl: WS_URL,
    });

    // True após o WebSocket ligar pela 1ª vez (evita overlay em reconnects)
    const [hasConnectedOnce, setHasConnectedOnce] = useState<boolean>(false);

    const [processingProgress, setProcessingProgress] = useState<ProcessingProgress | null>(null);
    const [silenceCountdown, setSilenceCountdown] = useState<SilenceCountdown | null>(null);
    const [memoryInfo, setMemoryInfo] = useState<MemoryInfo | null>(null);

    const wsRef = useRef<WebSocket | null>(null);
    const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const startTimeRef = useRef<number>(0);
    const trackStartTimeRef = useRef<number>(0);
    const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isConnectingRef = useRef<boolean>(false);
    const reconnectAttemptsRef = useRef<number>(0);

    const [activePlaybackTrack, setActivePlaybackTrack] = useState<Track | null>(null);
    const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);
    const [playbackTime, setPlaybackTime] = useState<number>(0);
    const [playbackDuration, setPlaybackDuration] = useState<number>(0);
    const [playbackRate, setPlaybackRate] = useState<number>(1.0);
    const audioElementRef = useRef<HTMLAudioElement | null>(null);

    // ─── Harmonizacao de volume ───────────────────────────────
    const [harmonizeEnabled, setHarmonizeEnabledState] = useState<boolean>(() => {
        try { return localStorage.getItem('aguia.harmonize.v1') !== 'off'; } catch { return true; }
    });
    const [harmonizeProgress, setHarmonizeProgress] = useState<{ phase: string; current: number; total: number; filename: string } | null>(null);
    const [harmonizeResult, setHarmonizeResult] = useState<any | null>(null);
    // ─── Edicao de faixa (cortar / dividir) ───────────────────
    const [editBusy, setEditBusy] = useState<boolean>(false);
    const [editResult, setEditResult] = useState<any | null>(null);

    const [isShuffleMode, setIsShuffleMode] = useState<boolean>(false);
    // Repeticao: off (so esta faixa) | once (lista 1x) | times (lista N x) | all (continuo) | one (mesma faixa)
    const REPEAT_ORDER: RepeatMode[] = ['off', 'once', 'times', 'all', 'one'];
    const [repeatMode, setRepeatMode] = useState<RepeatMode>(() => {
        try {
            const v = localStorage.getItem('aguia.repeatMode.v1') as RepeatMode | null;
            return v && ['off', 'once', 'times', 'all', 'one'].includes(v) ? v : 'off';
        } catch { return 'off'; }
    });
    const [repeatTimes, setRepeatTimesState] = useState<number>(() => {
        try {
            const n = parseInt(localStorage.getItem('aguia.repeatTimes.v1') || '2', 10);
            return n >= 2 && n <= 99 ? n : 2;
        } catch { return 2; }
    });
    const repeatModeRef = useRef<RepeatMode>(repeatMode);
    const repeatTimesRef = useRef<number>(repeatTimes);
    const tracksRef = useRef<Track[]>([]);
    const playedCountRef = useRef<number>(0);   // faixas concluidas desde que o utilizador iniciou
    const autoAdvanceRef = useRef<boolean>(false);
    const errorStreakRef = useRef<number>(0);
    const playNextTrackRef = useRef<(() => void) | null>(null);
    const isAutoPlay = repeatMode !== 'off';

    const startTimer = useCallback(() => {
        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = setInterval(() => {
            const now = Date.now();
            setElapsedMs(now - startTimeRef.current);
            setCurrentTrackElapsedMs(now - trackStartTimeRef.current);
        }, 100);
    }, []);

    const stopTimer = useCallback(() => {
        if (timerIntervalRef.current) {
            clearInterval(timerIntervalRef.current);
            timerIntervalRef.current = null;
        }
    }, []);

    const sendTelemetryEvent = useCallback((
        eventType: string,
        extraData: Record<string, any> = {}
    ) => {
        const event = {
            event_type: eventType,
            app_version: '1.0.0',
            os_info: navigator.userAgent,
            duration_seconds: elapsedMs / 1000,
            track_count: sessionTrackCount,
            recording_mode: recordingMode,
            user_id: 'anonymous',
            extra_data: JSON.stringify(extraData),
        };

        telemetryService.sendTelemetry(event).then((response) => {
            if (response) {
                console.log('[TELEMETRY] Evento enviado:', eventType);
            }
        }).catch((error) => {
            console.error('[TELEMETRY] Falha ao enviar:', error);
        });
    }, [elapsedMs, sessionTrackCount, recordingMode]);

    const connectWebSocket = useCallback(() => {
        if (isConnectingRef.current) return;
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return;
        if (wsRef.current && wsRef.current.readyState === WebSocket.CONNECTING) return;
        if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
            reconnectTimeoutRef.current = null;
        }

        isConnectingRef.current = true;

        try {
            const socket = new WebSocket(WS_URL);
            wsRef.current = socket;

            socket.onopen = () => {
                isConnectingRef.current = false;
                reconnectAttemptsRef.current = 0;
                setBackendStatus({ connected: true, type: 'desktop_ws', serverUrl: WS_URL });
                setHasConnectedOnce(true);
                setErrorMessage(null);

                socket.send(JSON.stringify({ action: 'get_recordings' }));
                socket.send(JSON.stringify({ action: 'get_folders' }));
                socket.send(JSON.stringify({ action: 'get_status' }));
                socket.send(JSON.stringify({ action: 'get_root_directory' }));
                socket.send(JSON.stringify(silenceMessage(silenceConfigRef.current)));

                sendTelemetryEvent('app_started', { connection: 'websocket', url: WS_URL });
            };

            socket.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    const type = data.type;
                    const payload = data.data;

                    if (type === 'level') {
                        let db = -60;
                        let bands: number[] = [];

                        if (typeof payload === 'number') {
                            db = payload;
                        } else if (payload && typeof payload === 'object') {
                            db = payload.db ?? -60;
                            bands = payload.bands ?? [];
                        }

                        const clampedDb = Math.max(-80, Math.min(0, db));
                        setTelemetry((prev) => ({
                            ...prev,
                            db: Math.round(clampedDb * 10) / 10,
                            peakDb: Math.max(prev.peakDb, clampedDb),
                            leftDb: clampedDb,
                            rightDb: clampedDb,
                            isSilence: clampedDb < silenceConfig.thresholdDb,
                            bands: bands,
                        }));
                    } else if (type === 'status') {
                        if (payload && payload.recording !== undefined) {
                            if (payload.recording) {
                                // Sincronizar com o backend: se ja estava a gravar
                                // antes (ex: gravacao em background), usar o elapsed
                                // que o backend envia em vez de comecar do zero.
                                if (typeof payload.recording_elapsed_seconds === 'number') {
                                    startTimeRef.current = Date.now() - (payload.recording_elapsed_seconds * 1000);
                                } else {
                                    startTimeRef.current = Date.now();
                                }
                                if (payload.paused) {
                                    // Em pausa: o relógio fica parado (antes voltava a contar).
                                    setRecordingState('paused');
                                    stopTimer();
                                    setElapsedMs(Date.now() - startTimeRef.current);
                                } else {
                                    setRecordingState('recording');
                                    trackStartTimeRef.current = Date.now();
                                    startTimer();
                                }
                            } else {
                                setRecordingState('idle');
                                stopTimer();
                            }
                        }
                        if (payload && payload.auto_split !== undefined) {
                            setRecordingMode(payload.auto_split ? 'auto_split' : 'continuous');
                        }
                        if (payload && payload.recording !== undefined) {
                            setFreeSplit((payload.free_split as CortesGratis) ?? null);
                        }
                        if (payload && payload.tracks_saved !== undefined) {
                            setSessionTrackCount(payload.tracks_saved);
                        }
                        if (payload && payload.active_folder !== undefined) {
                            setActiveFolder(payload.active_folder);
                        }
                        if (payload && payload.ignore_windows_sounds !== undefined) {
                            setIgnoreWindowsSoundsState(payload.ignore_windows_sounds);
                        }
                        if (payload && payload.pycaw_available !== undefined) {
                            setPycawAvailable(payload.pycaw_available);
                        }
                        if (payload && payload.audio_source !== undefined) {
                            setAudioSourceState(payload.audio_source);
                        }
                        if (payload && payload.audio_source_info !== undefined) {
                            setAudioSourceInfo(payload.audio_source_info);
                        }
                        if (payload && payload.mix_ratio !== undefined) {
                            setMixRatioState(payload.mix_ratio);
                        }
                        if (payload && payload.mic_volume !== undefined) {
                            setMicVolumeState(payload.mic_volume);
                        }
                    } else if (type === 'recordings') {
                        if (Array.isArray(payload)) {
                            const mappedTracks: Track[] = payload.map((t: any) => ({
                                id: t.filename || t.id,
                                filename: t.filename,
                                size: t.size || 0,
                                created: t.created || new Date().toISOString(),
                                path: t.folder || 'main',
                                duration: t.duration || 0,
                                gainDb: t.gain_db ?? null,
                                blobUrl: urlNavegador(t.filename),
                            }));
                            setTracks(mappedTracks);
                            if (mappedTracks.length > 0) setLastRecording(mappedTracks[0]);
                        }
                    } else if (type === 'edit_track_done') {
                        setEditBusy(false);
                        setEditResult(payload);
                    } else if (type === 'harmonize_progress') {
                        setHarmonizeProgress(payload);
                    } else if (type === 'move_track_done') {
                        if (payload && payload.success === false) {
                            setErrorMessage(`Não foi possível mover a faixa: ${payload.error || 'erro desconhecido'}`);
                        }
                    } else if (type === 'harmonize_done') {
                        setHarmonizeProgress(null);
                        setHarmonizeResult(payload);
                    } else if (type === 'folders') {
                        if (Array.isArray(payload)) {
                            const mappedFolders: Folder[] = [
                                { name: 'main', path: 'main', track_count: 0 },
                                ...payload.map((f: any) => ({
                                    name: f.name,
                                    path: f.path,
                                    track_count: f.track_count || 0,
                                })),
                            ];
                            setFolders(mappedFolders);
                        }
                    } else if (type === 'silence_countdown') {
                        if (payload && payload.seconds_left !== undefined) {
                            setSilenceCountdown(payload as SilenceCountdown);
                        }
                    } else if (type === 'memory_info') {
                        if (payload && payload.available_gb !== undefined) {
                            setMemoryInfo(payload as MemoryInfo);
                        }
                    } else if (type === 'processing_progress') {
                        if (payload && payload.phase) {
                            setProcessingProgress(payload as ProcessingProgress);
                        }
                    } else if (type === 'stop_ack') {
                        setProcessingProgress({
                            phase: 'splitting',
                            current: 0,
                            total: 0,
                            progress: 0,
                        });
                    } else if (type === 'notice') {
                        const n = payload as AudioNotice;
                        if (!n || !n.level) {
                            // ignorar
                        } else if (n.level === 'clear') {
                            setAudioNotice((cur) => (cur && cur.code === n.code ? null : cur));
                        } else {
                            if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
                            noticeTimerRef.current = null;
                            setAudioNotice(n);
                            if (n.level === 'info') {
                                noticeTimerRef.current = setTimeout(() => setAudioNotice(null), 8000);
                            }
                        }
                    } else if (type === 'error') {
                        if (payload && payload.message) {
                            setErrorMessage(payload.message);
                        }
                        setProcessingProgress(null);
                    } else if (type === 'stopped') {
                        setRecordingState('idle');
                        setAudioNotice(null);
                        stopTimer();
                        setProcessingProgress(null);
                        setSilenceCountdown(null);
                        socket.send(JSON.stringify({ action: 'get_recordings' }));
                        // O motor do Windows corta ao guardar: só agora se podem ligar outra vez.
                        if (reporCortesRef.current) {
                            reporCortesRef.current = false;
                            socket.send(JSON.stringify({ action: 'enable_auto_split' }));
                        }
                    } else if (type === 'track_saved') {
                        if (payload) {
                            const newTrack: Track = {
                                id: payload.filename,
                                filename: payload.filename,
                                size: payload.size || 0,
                                created: payload.created || new Date().toISOString(),
                                path: activeFolder,
                                duration: payload.duration || 0,
                                blobUrl: urlNavegador(payload.filename),
                            };
                            setTracks((prev) => [newTrack, ...prev]);
                            setLastRecording(newTrack);
                            setSessionTrackCount((prev) => prev + 1);
                            sendTelemetryEvent('track_saved', { filename: payload.filename, duration: payload.duration || 0 });
                        }
                    } else if (type === 'free_split') {
                        if (payload) setFreeSplit(payload as CortesGratis);
                    } else if (type === 'split_mode_changed') {
                        if (payload && payload.auto_split !== undefined) {
                            setRecordingMode(payload.auto_split ? 'auto_split' : 'continuous');
                        }
                    } else if (type === 'folder_set') {
                        if (payload && payload.folder) {
                            setActiveFolder(payload.folder);
                        }
                    } else if (type === 'folder_deleted') {
                        if (payload && !payload.success && payload.error) {
                            setErrorMessage(`Erro ao apagar pasta: ${payload.error}`);
                        }
                    } else if (type === 'directory_info') {
                        if (payload && payload.directory) {
                            setRootDirectory(payload.directory);
                        }
                    } else if (type === 'directory_set') {
                        if (payload && payload.success && payload.directory) {
                            setRootDirectory(payload.directory);
                            socket.send(JSON.stringify({ action: 'get_recordings' }));
                        }
                    } else if (type === 'force_close') {
                        console.warn('[WS] Sessão terminada por nova janela:', payload?.message);
                        setErrorMessage(
                            'Esta janela foi substituída por uma nova sessão. ' +
                            'Pode fechá-la com segurança.'
                        );
                    }
                } catch (error) {
                    console.error('[WS] Erro ao processar mensagem:', error);
                }
            };

            socket.onclose = () => {
                isConnectingRef.current = false;
                setBackendStatus((prev) => ({ ...prev, connected: false, type: 'browser' }));

                // Se estava a gravar quando perdeu conexao, avisar o utilizador
                if (recordingState === 'recording' || recordingState === 'paused') {
                    setErrorMessage('Conexao perdida com o backend. A gravacao pode ter sido interrompida.');
                    setRecordingState('idle');
                    stopTimer();
                    setTelemetry({ db: -60, peakDb: -60, leftDb: -60, rightDb: -60, isSilence: false, silenceProgress: 0, isClipping: false, bands: [] });
                }

                const attempts = reconnectAttemptsRef.current;
                const delay = Math.min(1000 * Math.pow(2, attempts), 10000);
                reconnectAttemptsRef.current++;
                reconnectTimeoutRef.current = setTimeout(() => connectWebSocket(), delay);
            };

            socket.onerror = () => {
                console.error('[WS] Erro de conexão');
            };
        } catch (error) {
            isConnectingRef.current = false;
            setBackendStatus((prev) => ({ ...prev, connected: false, type: 'browser' }));
            reconnectTimeoutRef.current = setTimeout(() => connectWebSocket(), 3000);
        }
    }, [silenceConfig.thresholdDb, sendTelemetryEvent, recordingState, stopTimer]);

    useEffect(() => {
        connectWebSocket();
        return () => {
            if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
            if (wsRef.current) {
                wsRef.current.onclose = null;
                wsRef.current.close();
            }
            stopTimer();
        };
    }, []);

    // Heartbeat: verifica se o backend esta vivo quando o WS esta fechado
    useEffect(() => {
        const heartbeatInterval = setInterval(async () => {
            if (wsRef.current?.readyState === WebSocket.OPEN) return;

            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 3000);

                const response = await fetch(`${API_URL}/api/status`, {
                    method: 'GET',
                    signal: controller.signal,
                });

                clearTimeout(timeoutId);

                if (response.ok) {
                    if (wsRef.current?.readyState !== WebSocket.OPEN &&
                        wsRef.current?.readyState !== WebSocket.CONNECTING) {
                        console.log('[HEARTBEAT] Backend vivo mas WS fechado - a reconectar...');
                        connectWebSocket();
                    }
                }
            } catch {
                // Backend esta offline - nada a fazer
            }
        }, 10000);

        return () => clearInterval(heartbeatInterval);
    }, [connectWebSocket]);

    const startRecording = useCallback(() => {
        if (wsRef.current?.readyState !== WebSocket.OPEN) {
            setErrorMessage('Backend não conectado');
            return;
        }
        setErrorMessage(null);
        startTimeRef.current = Date.now();
        trackStartTimeRef.current = Date.now();
        setElapsedMs(0);
        setCurrentTrackElapsedMs(0);
        setSessionTrackCount(0);
        wsRef.current.send(JSON.stringify({ action: 'start', stream_level: true }));
        setRecordingState('recording');
        startTimer();
        sendTelemetryEvent('recording_started', { mode: recordingMode, timer: timerMinutes });
    }, [startTimer, sendTelemetryEvent, recordingMode, timerMinutes]);

    const stopRecording = useCallback(() => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'stop' }));
        }
        sendTelemetryEvent('recording_stopped', { duration_seconds: elapsedMs / 1000, track_count: sessionTrackCount, mode: recordingMode });
        setRecordingState('idle');
        stopTimer();
        setTelemetry({ db: -60, peakDb: -60, leftDb: -60, rightDb: -60, isSilence: false, silenceProgress: 0, isClipping: false });
    }, [stopTimer, sendTelemetryEvent, elapsedMs, sessionTrackCount, recordingMode]);

    const pauseRecording = useCallback(() => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'pause' }));
        }
        setRecordingState('paused');
        stopTimer();
    }, [stopTimer]);

    const resumeRecording = useCallback(() => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'pause' }));
        }
        setRecordingState('recording');
        startTimer();
    }, [startTimer]);

    const splitTrackNow = useCallback(() => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'split_now' }));
        }
        trackStartTimeRef.current = Date.now();
        setCurrentTrackElapsedMs(0);
    }, []);

    const changeRecordingMode = useCallback((mode: RecordingMode) => {
        setRecordingMode(mode);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: mode === 'auto_split' ? 'enable_auto_split' : 'disable_auto_split' }));
        }
    }, []);

    /** Limite grátis: esta gravação deixa de ser cortada; os cortes voltam quando ela estiver guardada. */
    const suspendAutoSplit = useCallback(() => {
        reporCortesRef.current = true;
        changeRecordingMode('continuous');
    }, [changeRecordingMode]);
    const restoreAutoSplit = useCallback(() => {
        reporCortesRef.current = false;
        changeRecordingMode('auto_split');
    }, [changeRecordingMode]);

    const changeInputGain = useCallback((gain: number) => {
        setInputGain(gain);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'set_input_volume', volume: Math.round(gain * 100) }));
        }
    }, []);

    const changeOutputVolume = useCallback((vol: number) => {
        setOutputVolume(vol);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'set_output_volume', volume: Math.round(vol * 100) }));
        }
        if (audioElementRef.current) audioElementRef.current.volume = vol;
    }, []);

    const setRecordingTimer = useCallback((minutes: number) => {
        setTimerMinutes(minutes);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'set_recording_timer', minutes }));
        }
    }, []);

    const changeAutoStopSilence = useCallback((seconds: number) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'set_auto_stop_silence', seconds }));
        }
    }, []);

    const changeOutputFormat = useCallback((format: string) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'set_output_format', format }));
        }
    }, []);

    const changeMp3Bitrate = useCallback((bitrate: string) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'set_mp3_bitrate', bitrate }));
        }
    }, []);

    const changeOpusBitrate = useCallback((bitrate: string) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'set_opus_bitrate', bitrate }));
        }
    }, []);

    const changeEnableSpectrum = useCallback((enabled: boolean) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'set_enable_spectrum', enabled }));
        }
    }, []);

    const changeIgnoreWindowsSounds = useCallback((enabled: boolean) => {
        setIgnoreWindowsSoundsState(enabled);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'set_ignore_windows_sounds', enabled }));
        }
    }, []);

    const changeAudioSource = useCallback((source: string) => {
        setAudioSourceState(source);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'set_audio_source', source }));
        }
    }, []);

    const changeMixRatio = useCallback((ratio: number) => {
        setMixRatioState(ratio);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'set_mix_ratio', ratio }));
        }
    }, []);

    const changeMicVolume = useCallback((volume: number) => {
        setMicVolumeState(volume);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'set_mic_volume', volume }));
        }
    }, []);

    const handleSetRootDirectory = useCallback((directory: string) => {
        setRootDirectory(directory);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'set_root_directory', directory }));
        }
    }, []);

    const playTrack = useCallback((track: Track) => {
        if (activePlaybackTrack?.id === track.id) {
            autoAdvanceRef.current = false;
            if (isPlayingAudio) {
                audioElementRef.current?.pause();
                setIsPlayingAudio(false);
            } else {
                audioElementRef.current?.play().catch(() => {});
                setIsPlayingAudio(true);
            }
            return;
        }

        if (!autoAdvanceRef.current) {
            playedCountRef.current = 0;  // inicio manual: recomeca a contagem
            errorStreakRef.current = 0;
        }
        autoAdvanceRef.current = false;

        audioElementRef.current?.pause();
        setIsPlayingAudio(false);
        setActivePlaybackTrack(track);
        setPlaybackTime(0);
        setPlaybackDuration(track.duration || 0);

        const audioUrl = urlNavegador(track.filename) ?? API_URL + '/api/audio/' + encodeURIComponent(track.filename);
        const audio = new Audio();
        audio.crossOrigin = 'anonymous'; // necessario para o Web Audio (EQ da reproducao)
        audio.src = audioUrl;
        fx.setTrackGainDb(track.gainDb ?? 0);
        audio.volume = outputVolume;
        audio.playbackRate = playbackRate;
        fx.attach(audio);
        fx.resume();

        audio.onended = () => {
            errorStreakRef.current = 0;
            playedCountRef.current += 1;
            const mode = repeatModeRef.current;
            if (mode === 'one') {
                audio.currentTime = 0;
                audio.play().catch(() => setIsPlayingAudio(false));
                return;
            }
            setIsPlayingAudio(false);
            setPlaybackTime(0);
            if (mode === 'off') return;
            const total = tracksRef.current.length;
            const passes = mode === 'once' ? 1 : mode === 'times' ? repeatTimesRef.current : Infinity;
            if (playedCountRef.current >= total * passes) {
                playedCountRef.current = 0;  // lista concluida
                return;
            }
            autoAdvanceRef.current = true;
            setTimeout(() => playNextTrackRef.current?.(), 300);
        };

        audio.onloadedmetadata = () => {
            if (audio.duration && Number.isFinite(audio.duration)) setPlaybackDuration(audio.duration);
        };

        audio.ontimeupdate = () => {
            setPlaybackTime(audio.currentTime);
            if (audio.duration && !isNaN(audio.duration)) setPlaybackDuration(audio.duration);
        };

        audio.onerror = () => {
            setIsPlayingAudio(false);
            setErrorMessage('Erro ao reproduzir áudio');
            errorStreakRef.current += 1;
            playedCountRef.current += 1;
            const mode = repeatModeRef.current;
            if (mode !== 'off' && mode !== 'one' && errorStreakRef.current <= tracksRef.current.length) {
                autoAdvanceRef.current = true;
                setTimeout(() => playNextTrackRef.current?.(), 500);
            }
        };

        audioElementRef.current = audio;
        audio.play().then(() => setIsPlayingAudio(true)).catch(() => {
            setIsPlayingAudio(false);
            setErrorMessage('Falha ao reproduzir');
        });
    }, [activePlaybackTrack, isPlayingAudio, outputVolume, playbackRate]);

    /**
     * Importa um ficheiro de áudio de outra pasta para a pasta ativa (para o editar).
     * Devolve o nome com que ficou guardado, ou null se falhou.
     */
    const importAudio = useCallback(async (file: File): Promise<string | null> => {
        setErrorMessage(null);
        try {
            const noNavegador = (window as unknown as {
                __aguiaImportar?: (f: File, pasta: string) => Promise<string>;
            }).__aguiaImportar;
            let nome: string;
            if (noNavegador) {
                nome = await noNavegador(file, activeFolder);
            } else {
                const corpo = new FormData();
                corpo.append('file', file, file.name);
                corpo.append('folder', activeFolder);
                const r = await fetch(`${API_URL}/api/import`, { method: 'POST', body: corpo });
                if (r.status === 404 || r.status === 405) {
                    throw new Error('o motor instalado é antigo; descarregue e instale o motor de novo a partir do site');
                }
                const dados = await r.json().catch(() => ({}));
                if (!r.ok || !dados.success) throw new Error(dados.error || `erro ${r.status}`);
                nome = dados.filename;
            }
            if (wsRef.current?.readyState === WebSocket.OPEN) {
                wsRef.current.send(JSON.stringify({ action: 'get_recordings' }));
                wsRef.current.send(JSON.stringify({ action: 'get_folders' }));
            }
            return nome;
        } catch (e) {
            setErrorMessage(`Não foi possível importar "${file.name}": ${(e as Error).message}`);
            return null;
        }
    }, [activeFolder]);

    const setHarmonizeEnabled = useCallback((enabled: boolean) => {
        setHarmonizeEnabledState(enabled);
        try { localStorage.setItem('aguia.harmonize.v1', enabled ? 'on' : 'off'); } catch { /* ignorar */ }
    }, []);

    // Limite de tempo: sem resposta do backend nao deixar o ecra preso a "processar"
    useEffect(() => {
        if (!harmonizeProgress) return;
        const noAck = harmonizeProgress.total === 0;
        const id = window.setTimeout(() => {
            setHarmonizeProgress(null);
            setHarmonizeResult({
                success: false,
                error: noAck ? 'sem resposta do backend (reinicie a aplicacao)' : 'tempo esgotado',
            });
        }, noAck ? 15000 : 180000);
        return () => window.clearTimeout(id);
    }, [harmonizeProgress]);

    const harmonizeFolder = useCallback((folder: string, mode: 'playback' | 'rewrite') => {
        if (wsRef.current?.readyState !== WebSocket.OPEN) return;
        setHarmonizeResult(null);
        setHarmonizeProgress({ phase: 'measuring', current: 0, total: 0, filename: '' });
        wsRef.current.send(JSON.stringify({ action: 'harmonize_folder', folder, mode }));
    }, []);

    const editTrack = useCallback((p: { filename: string; folder: string; op: string; at: number; end?: number; deleteOriginal: boolean }) => {
        if (wsRef.current?.readyState !== WebSocket.OPEN) return;
        setEditResult(null);
        setEditBusy(true);
        wsRef.current.send(JSON.stringify({
            action: 'edit_track', filename: p.filename, folder: p.folder, op: p.op,
            at: p.at, end: p.end, delete_original: p.deleteOriginal,
        }));
    }, []);

    /** Cópia mais leve da faixa (outro bitrate/formato). O resultado chega como edit_track_done. */
    const compressTrack = useCallback((p: { filename: string; folder: string; format: string; kbps: number; deleteOriginal: boolean }) => {
        if (wsRef.current?.readyState !== WebSocket.OPEN) return;
        setEditResult(null);
        setEditBusy(true);
        wsRef.current.send(JSON.stringify({
            action: 'compress_track', filename: p.filename, folder: p.folder, format: p.format,
            kbps: p.kbps, delete_original: p.deleteOriginal,
        }));
    }, []);

    useEffect(() => {
        if (!editBusy) return;
        // Recodificar uma gravação longa demora: 15 min antes de desistir.
        const id = window.setTimeout(() => {
            setEditBusy(false);
            setEditResult({ success: false, error: 'sem resposta do motor (se o motor é antigo, instale a versão nova)' });
        }, 900000);
        return () => window.clearTimeout(id);
    }, [editBusy]);

    const clearHarmonize = useCallback((folder: string) => {
        if (wsRef.current?.readyState !== WebSocket.OPEN) return;
        setHarmonizeResult(null);
        wsRef.current.send(JSON.stringify({ action: 'clear_harmonize', folder }));
    }, []);

    // Aplica o ajuste da faixa que esta a tocar (e reage a recarregamentos da lista)
    useEffect(() => {
        const cur = activePlaybackTrack
            ? tracks.find((t) => t.id === activePlaybackTrack.id && t.path === activePlaybackTrack.path)
            : undefined;
        fx.setTrackGainEnabled(harmonizeEnabled);
        fx.setTrackGainDb(cur?.gainDb ?? 0);
    }, [tracks, activePlaybackTrack, harmonizeEnabled]);

    const playNextTrack = useCallback(() => {
        if (!activePlaybackTrack || tracks.length === 0) return;
        const currentIndex = tracks.findIndex((t: Track) => t.id === activePlaybackTrack.id);
        let nextIndex: number;
        if (isShuffleMode) {
            if (tracks.length === 1) nextIndex = 0;
            else {
                do { nextIndex = Math.floor(Math.random() * tracks.length); } while (nextIndex === currentIndex);
            }
        } else {
            nextIndex = currentIndex + 1;
            if (nextIndex >= tracks.length) nextIndex = 0;
        }
        const nextTrack = tracks[nextIndex];
        if (nextTrack) playTrack(nextTrack);
    }, [activePlaybackTrack, tracks, isShuffleMode, playTrack]);

    const playPreviousTrack = useCallback(() => {
        if (!activePlaybackTrack || tracks.length === 0) return;
        const currentIndex = tracks.findIndex((t: Track) => t.id === activePlaybackTrack.id);
        let prevIndex: number;
        if (isShuffleMode) {
            if (tracks.length === 1) prevIndex = 0;
            else {
                do { prevIndex = Math.floor(Math.random() * tracks.length); } while (prevIndex === currentIndex);
            }
        } else {
            prevIndex = currentIndex - 1;
            if (prevIndex < 0) prevIndex = tracks.length - 1;
        }
        const prevTrack = tracks[prevIndex];
        if (prevTrack) playTrack(prevTrack);
    }, [activePlaybackTrack, tracks, isShuffleMode, playTrack]);

    useEffect(() => {
        playNextTrackRef.current = playNextTrack;
    }, [playNextTrack]);

    const toggleShuffleMode = useCallback(() => setIsShuffleMode(prev => !prev), []);
    useEffect(() => { tracksRef.current = tracks; }, [tracks]);
    useEffect(() => { repeatModeRef.current = repeatMode; }, [repeatMode]);
    useEffect(() => { repeatTimesRef.current = repeatTimes; }, [repeatTimes]);

    const cycleRepeatMode = useCallback(() => {
        setRepeatMode((prev) => {
            const next = REPEAT_ORDER[(REPEAT_ORDER.indexOf(prev) + 1) % REPEAT_ORDER.length];
            repeatModeRef.current = next;
            playedCountRef.current = 0;
            try { localStorage.setItem('aguia.repeatMode.v1', next); } catch { /* ignorar */ }
            return next;
        });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const setRepeatTimes = useCallback((n: number) => {
        const v = Math.max(2, Math.min(99, Math.round(n)));
        repeatTimesRef.current = v;
        setRepeatTimesState(v);
        try { localStorage.setItem('aguia.repeatTimes.v1', String(v)); } catch { /* ignorar */ }
    }, []);

    const stopPlayback = useCallback(() => {
        audioElementRef.current?.pause();
        if (audioElementRef.current) audioElementRef.current.currentTime = 0;
        setIsPlayingAudio(false);
        setPlaybackTime(0);
    }, []);

    const seekPlayback = useCallback((targetSec: number) => {
        if (audioElementRef.current) {
            audioElementRef.current.currentTime = targetSec;
            setPlaybackTime(targetSec);
        }
    }, []);

    const changePlaybackRate = useCallback((rate: number) => {
        setPlaybackRate(rate);
        if (audioElementRef.current) audioElementRef.current.playbackRate = rate;
    }, []);

    const renameTrack = useCallback((trackId: string, newFilename: string) => {
        const cleanName = newFilename.trim().endsWith('.mp3') ? newFilename.trim() : newFilename.trim() + '.mp3';
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'rename', filename: trackId, new_name: cleanName }));
        }
        setTracks((prev) => prev.map((t) => (t.id === trackId ? { ...t, filename: cleanName } : t)));
    }, []);

    const deleteTrack = useCallback((trackId: string) => {
        const target = tracks.find((t) => t.id === trackId);
        const isActive = activePlaybackTrack?.id === trackId;
        const wasPlaying = isActive && isPlayingAudio;
        let nextToPlay: Track | undefined;

        if (isActive) {
            // Libertar o ficheiro antes de o apagar (o Windows bloqueia ficheiros em uso).
            // Os handlers sao anulados para o src vazio nao disparar onerror/onended.
            const audio = audioElementRef.current;
            if (audio) {
                audio.onended = null;
                audio.onerror = null;
                audio.ontimeupdate = null;
                audio.pause();
                audio.removeAttribute('src');
                audio.load();
            }
            audioElementRef.current = null;
            setIsPlayingAudio(false);
            setPlaybackTime(0);
            setActivePlaybackTrack(null);

            // Se estava a tocar, continua com a faixa seguinte
            if (wasPlaying) {
                const remaining = tracks.filter((t) => t.id !== trackId);
                if (remaining.length > 0) {
                    if (isShuffleMode) {
                        nextToPlay = remaining[Math.floor(Math.random() * remaining.length)];
                    } else {
                        const idx = tracks.findIndex((t) => t.id === trackId);
                        nextToPlay = remaining[Math.min(Math.max(idx, 0), remaining.length - 1)];
                    }
                }
            }
        }

        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({
                action: 'delete',
                filename: trackId,
                folder: target?.path ?? 'main',
            }));
        }
        setTracks((prev) => prev.filter((t) => t.id !== trackId));

        if (nextToPlay) {
            const next = nextToPlay;
            setTimeout(() => playTrack(next), 200);
        }
    }, [tracks, activePlaybackTrack, isPlayingAudio, isShuffleMode, playTrack]);

    const deleteAllTracks = useCallback(() => {
        stopPlayback();
        setActivePlaybackTrack(null);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'delete_all' }));
        }
        setTracks([]);
        setLastRecording(null);
    }, [stopPlayback]);

    const createFolder = useCallback((name: string) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'create_folder', name: trimmed }));
        }
        setFolders((prev) => {
            if (prev.some((f) => f.name.toLowerCase() === trimmed.toLowerCase())) return prev;
            return [...prev, { name: trimmed, path: trimmed, track_count: 0 }];
        });
    }, []);

    const setActiveFolderName = useCallback((folderName: string) => {
        // Não atualizar localmente — esperar confirmação do backend
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'set_output_folder', folder: folderName }));
        } else {
            // Sem WS, atualizar localmente (fallback)
            setActiveFolder(folderName);
        }
    }, []);

    const deleteFolder = useCallback((folderName: string) => {
        if (!folderName || folderName === 'main') return;
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'delete_folder', folder: folderName }));
        }
        // Se apagou a pasta selecionada, voltar para "Todos"
        if (selectedFolder === folderName) {
            setSelectedFolder(null);
        }
    }, [selectedFolder]);

    // Mover a faixa para outra pasta (antes só mudava a etiqueta no ecrã; o ficheiro ficava onde estava).
    const changeTrackFolder = useCallback((trackId: string, newFolder: string) => {
        const track = tracksRef.current.find((t) => t.id === trackId);
        if (!track || track.path === newFolder) return;
        setTracks((prev) => prev.map((t) => (t.id === trackId ? { ...t, path: newFolder } : t)));
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'move_track', filename: track.filename, from: track.path || 'main', to: newFolder }));
        }
    }, []);

    const refreshAudioDevices = useCallback(async () => {
        console.log('[DEVICES] Backend gerencia dispositivos');
    }, []);

    const filteredTracks = selectedFolder ? tracks.filter((t) => t.path === selectedFolder) : tracks;
    // A pasta principal mostrava sempre 0 faixas: a contagem vem das gravações.
    const foldersWithCounts = folders.map((f) =>
        f.name === 'main' ? { ...f, track_count: tracks.filter((t) => (t.path || 'main') === 'main').length } : f,
    );

    return {
        // Expor o WebSocket ref para o hook useEq
        wsRef,
        hasConnectedOnce,
        recordingState,
        recordingMode,
        setRecordingMode: changeRecordingMode,
        freeSplit,
        suspendAutoSplit,
        restoreAutoSplit,
        elapsedMs,
        currentTrackElapsedMs,
        sessionTrackCount,
        silenceConfig,
        setSilenceConfig,
        inputGain,
        setInputGain: changeInputGain,
        outputVolume,
        setOutputVolume: changeOutputVolume,
        telemetry,
        tracks: filteredTracks,
        allTracks: tracks,
        folders: foldersWithCounts,
        activeFolder,
        setActiveFolder: setActiveFolderName,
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
        processingProgress,
        silenceCountdown,
        memoryInfo,
        changeAutoStopSilence,
        changeOutputFormat,
        changeMp3Bitrate,
        changeOpusBitrate,
        changeEnableSpectrum,
        ignoreWindowsSounds,
        setIgnoreWindowsSounds: changeIgnoreWindowsSounds,
        pycawAvailable,
        audioSource,
        setAudioSource: changeAudioSource,
        audioSourceInfo,
        mixRatio,
        setMixRatio: changeMixRatio,
        micVolume,
        setMicVolume: changeMicVolume,
        startRecording,
        pauseRecording,
        resumeRecording,
        splitTrackNow,
        stopRecording,
        timerMinutes,
        setRecordingTimer,
        rootDirectory,
        setRootDirectory: handleSetRootDirectory,
        activePlaybackTrack,
        isPlayingAudio,
        playbackTime,
        playbackDuration,
        playbackRate,
        playTrack,
        stopPlayback,
        seekPlayback,
        changePlaybackRate,
        isShuffleMode,
        isAutoPlay,
        repeatMode,
        repeatTimes,
        cycleRepeatMode,
        setRepeatTimes,
        playNextTrack,
        playPreviousTrack,
        toggleShuffleMode,
        renameTrack,
        deleteTrack,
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
        deleteAllTracks,
        createFolder,
        deleteFolder,
        changeTrackFolder,
        refreshAudioDevices,
    };
}