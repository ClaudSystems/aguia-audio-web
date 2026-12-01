export type RecordingState = 'idle' | 'recording' | 'paused';
export type RecordingMode = 'continuous' | 'auto_split';
export type RepeatMode = 'off' | 'once' | 'times' | 'all' | 'one';
export type Language = 'pt' | 'en' | 'es' | 'fr' | 'zh';

export interface SilenceConfig {
  thresholdDb: number;
  minSilenceDuration: number;
  minTrackDuration: number;
}

export interface Track {
  id: string;
  filename: string;
  size: number;
  created: string;
  path: string;
  duration: number;
  blobUrl?: string;
  blob?: Blob;
  mimeType?: string;
  waveformPeaks?: number[];
  gainDb?: number | null; // ajuste de volume (harmonizacao), em dB
}

export interface Folder {
  name: string;
  path: string;
  track_count: number;
}

export interface AudioDevice {
  deviceId: string;
  label: string;
  groupId: string;
}

export interface AudioTelemetry {
  db: number;
  peakDb: number;
  leftDb: number;
  rightDb: number;
  isSilence: boolean;
  silenceProgress: number;
  isClipping: boolean;
  bands?: number[];
}

export interface BackendStatus {
  connected: boolean;
  type: 'browser' | 'desktop_ws';
  serverUrl: string;
  lastPing?: number;
}

// ─── Estado de processamento pós-gravação ─────────────────────────
export type ProcessingPhase =
    | 'idle'
    | 'recording'
    | 'splitting'
    | 'saving'
    | 'done'
    | 'error';

export interface ProcessingProgress {
  phase: ProcessingPhase;
  current: number;
  total: number;
  progress: number;
}

// ─── Auto-stop / silêncio ─────────────────────────────────────────
export interface SilenceCountdown {
  seconds_left: number;
  total: number;
  mode: 'continuous' | 'auto_split';
}

export interface AudioNotice {
  level: 'warning' | 'info' | 'clear';
  code: string;
  message: string;
}

export interface MemoryInfo {
  available_gb: number;
  estimate_hours: number;
}

// ─── EQ de 10 bandas ─────────────────────────────────────────
export interface EqSettings {
  enabled: boolean;
  frequencies: number[];
  gains_db: number[];
  q: number;
  gain_min: number;
  gain_max: number;
  custom_presets: EqCustomPreset[];
  max_custom_presets: number;
}

export interface EqCustomPreset {
  name: string;
  gains_db: number[];
}

export interface EqPreset {
  id: string;
  name: string;
  gains_db: number[];
  color: 'emerald' | 'cyan' | 'amber' | 'violet' | 'rose' | 'blue';
  icon?: string;
}