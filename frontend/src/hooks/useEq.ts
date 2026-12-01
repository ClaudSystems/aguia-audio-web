import React, { useState, useEffect, useCallback, useRef } from 'react';
import { EqSettings } from '../types';

const API_URL = 'http://127.0.0.1:8000';

const DEFAULT_FREQUENCIES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

const DEFAULT_EQ_SETTINGS: EqSettings = {
    enabled: true,
    frequencies: DEFAULT_FREQUENCIES,
    gains_db: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    q: 1.0,
    gain_min: -12,
    gain_max: 12,
    custom_presets: [],
    max_custom_presets: 5,
};

// ─── Presets padrão (frontend, não vão para o backend) ────────
export const BUILTIN_PRESETS = [
    { id: 'flat',   name: 'Flat',   gains_db: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],   color: 'emerald' },
    { id: 'bass',   name: 'Bass',   gains_db: [8, 6, 4, 2, 0, 0, 0, 0, 0, 0],   color: 'rose' },
    { id: 'treble', name: 'Treble', gains_db: [0, 0, 0, 0, 0, 2, 4, 6, 8, 8],   color: 'cyan' },
    { id: 'vocal',  name: 'Vocal',  gains_db: [-3, -2, 0, 3, 4, 4, 3, 1, 0, 0], color: 'violet' },
    { id: 'reggae', name: 'Reggae', gains_db: [6, 5, 3, 0, 0, 0, 1, 2, 3, 2],   color: 'amber' },
    { id: 'blues',  name: 'Blues',  gains_db: [4, 3, 2, 1, -1, 0, 1, 2, 3, 2],  color: 'blue' },
];

interface UseEqReturn {
    eq: EqSettings;
    setGain: (index: number, value: number) => void;
    setAllGains: (gains: number[]) => void;
    setEnabled: (enabled: boolean) => void;
    reset: () => void;
    applyPreset: (gains: number[]) => void;
    saveCustomPreset: (name: string) => void;
    deleteCustomPreset: (name: string) => void;
    isConnected: boolean;
    lastError: string | null;
}

export function useEq(wsRef: React.MutableRefObject<WebSocket | null>): UseEqReturn {
    const [eq, setEq] = useState<EqSettings>(DEFAULT_EQ_SETTINGS);
    const [isConnected, setIsConnected] = useState(false);
    const [lastError, setLastError] = useState<string | null>(null);
    const pendingRef = useRef<number | null>(null);

    // ─── Enviar via WebSocket (debounced) ─────────────────────
    const sendEq = useCallback((gains: number[], enabled?: boolean) => {
        if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
            return;
        }
        wsRef.current.send(JSON.stringify({
            action: 'set_eq_bands',
            bands: gains,
        }));
        if (enabled !== undefined) {
            wsRef.current.send(JSON.stringify({
                action: 'set_eq_enabled',
                enabled,
            }));
        }
    }, [wsRef]);

    const debouncedSendGains = useCallback((gains: number[]) => {
        if (pendingRef.current !== null) {
            clearTimeout(pendingRef.current);
        }
        pendingRef.current = window.setTimeout(() => {
            sendEq(gains);
            pendingRef.current = null;
        }, 60); // 60ms debounce (curva arrastada)
    }, [sendEq]);

    // ─── API pública ──────────────────────────────────────────
    const setGain = useCallback((index: number, value: number) => {
        setEq((prev) => {
            const clamped = Math.max(prev.gain_min, Math.min(prev.gain_max, value));
            const newGains = [...prev.gains_db];
            newGains[index] = clamped;
            debouncedSendGains(newGains);
            return { ...prev, gains_db: newGains };
        });
    }, [debouncedSendGains]);

    const setAllGains = useCallback((gains: number[]) => {
        if (gains.length !== DEFAULT_FREQUENCIES.length) return;
        setEq((prev) => {
            const clamped = gains.map((g) => Math.max(prev.gain_min, Math.min(prev.gain_max, g)));
            sendEq(clamped);
            return { ...prev, gains_db: clamped };
        });
    }, [sendEq]);

    const setEnabled = useCallback((enabled: boolean) => {
        setEq((prev) => {
            sendEq(prev.gains_db, enabled);
            return { ...prev, enabled };
        });
    }, [sendEq]);

    const reset = useCallback(() => {
        if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
        wsRef.current.send(JSON.stringify({ action: 'reset_eq' }));
        setEq((prev) => ({ ...prev, gains_db: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }));
    }, [wsRef]);

    const applyPreset = useCallback((gains: number[]) => {
        setAllGains(gains);
    }, [setAllGains]);

    const saveCustomPreset = useCallback((name: string) => {
        if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
        wsRef.current.send(JSON.stringify({
            action: 'save_eq_preset',
            name,
        }));
    }, [wsRef]);

    const deleteCustomPreset = useCallback((name: string) => {
        if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
        wsRef.current.send(JSON.stringify({
            action: 'delete_eq_preset',
            name,
        }));
    }, [wsRef]);

    // ─── Escutar mensagens WS (eq_state) ──────────────────────
    useEffect(() => {
        const ws = wsRef.current;
        if (!ws) return;

        const handleMessage = (event: MessageEvent) => {
            try {
                const data = JSON.parse(event.data);
                if (data.type === 'eq_state' && data.data) {
                    const state = data.data as EqSettings;
                    setEq((prev) => ({
                        ...prev,
                        ...state,
                        custom_presets: state.custom_presets || [],
                    }));
                    setIsConnected(true);
                } else if (data.type === 'eq_preset_saved') {
                    if (!data.data?.success) {
                        setLastError(data.data?.error || 'Erro ao guardar preset');
                    } else {
                        setLastError(null);
                    }
                } else if (data.type === 'eq_preset_deleted') {
                    if (!data.data?.success) {
                        setLastError(data.data?.error || 'Erro ao apagar preset');
                    } else {
                        setLastError(null);
                    }
                } else if (data.type === 'eq_locked') {
                    setLastError(data.data?.message || 'Funcionalidade Pro');
                }
            } catch {
                // Ignorar mensagens não-JSON
            }
        };

        ws.addEventListener('message', handleMessage);

        // Pedir estado inicial quando ligar
        const requestInitialState = () => {
            if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ action: 'get_eq_state' }));
            }
        };
        if (ws.readyState === WebSocket.OPEN) {
            requestInitialState();
        } else {
            ws.addEventListener('open', requestInitialState, { once: true });
        }

        return () => {
            ws.removeEventListener('message', handleMessage);
            ws.removeEventListener('open', requestInitialState);
        };
    }, [wsRef]);

    // ─── Fallback: pedir via HTTP ao arrancar ─────────────────
    useEffect(() => {
        fetch(`${API_URL}/api/status`)
            .then((r) => r.json())
            .then((data) => {
                if (data?.eq) {
                    setEq((prev) => ({
                        ...prev,
                        ...data.eq,
                        custom_presets: data.eq.custom_presets || [],
                    }));
                }
            })
            .catch(() => {});
    }, []);

    return {
        eq,
        setGain,
        setAllGains,
        setEnabled,
        reset,
        applyPreset,
        saveCustomPreset,
        deleteCustomPreset,
        isConnected,
        lastError,
    };
}