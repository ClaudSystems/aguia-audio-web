import { useState, useEffect, useCallback } from 'react';

const SETTINGS_KEY = 'aguia_settings';

interface AppSettings {
    language: string;
    recordingMode: string;
    silenceThreshold: number;
    silenceDuration: number;
    minTrackDuration: number;
    autoStopSilenceSeconds: number;
    outputFormat: string;
    mp3Bitrate: string;
    opusBitrate: string;
    enableSpectrum: boolean;
    inputGain: number;
    outputVolume: number;
    rootDirectory: string;
    timerMinutes: number;
    sendLogs: boolean;
}

const defaultSettings: AppSettings = {
    language: 'pt',
    recordingMode: 'auto_split',
    silenceThreshold: -42,
    silenceDuration: 1.8,
    minTrackDuration: 5,
    autoStopSilenceSeconds: 0,
    outputFormat: 'mp3',
    mp3Bitrate: '192k',
    opusBitrate: '96k',
    enableSpectrum: true,
    inputGain: 0.8,
    outputVolume: 0.85,
    rootDirectory: '',
    timerMinutes: 0,
    sendLogs: true,
};

export function usePersistentSettings() {
    const [settings, setSettings] = useState<AppSettings>(defaultSettings);

    useEffect(() => {
        // Buscar do backend
        fetch('http://127.0.0.1:8000/api/settings')
            .then(r => r.json())
            .then(data => {
                if (data && Object.keys(data).length > 0) {
                    setSettings({ ...defaultSettings, ...data });
                }
            })
            .catch(() => {});
    }, []);

    const updateSettings = useCallback((updates: Partial<AppSettings>) => {
        setSettings((prev) => {
            const newSettings = { ...prev, ...updates };

            // Normalizar rootDirectory
            if (newSettings.rootDirectory) {
                newSettings.rootDirectory = newSettings.rootDirectory.replace(/\\/g, '/');
            }

            fetch('http://127.0.0.1:8000/api/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newSettings),
            }).catch(() => {});

            return newSettings;
        });
    }, []);

    return { settings, updateSettings };
}