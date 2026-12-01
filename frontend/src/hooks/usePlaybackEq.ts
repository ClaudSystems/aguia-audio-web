import React, { useState, useCallback, useEffect } from 'react';
import { EqSettings } from '../types';
import * as fx from '../services/playbackFx';

const LS_KEY = 'aguia.playbackEq.v1';
const LS_TARGET = 'aguia.eqTarget.v1';
const ZEROS = () => new Array(fx.PB_FREQUENCIES.length).fill(0) as number[];

export type EqTarget = 'input' | 'playback';

function loadSaved(): { enabled: boolean; gains: number[] } {
    try {
        const raw = localStorage.getItem(LS_KEY);
        if (raw) {
            const p = JSON.parse(raw);
            if (Array.isArray(p.gains) && p.gains.length === fx.PB_FREQUENCIES.length) {
                return { enabled: !!p.enabled, gains: p.gains.map(Number) };
            }
        }
    } catch { /* localStorage indisponivel */ }
    return { enabled: false, gains: ZEROS() };
}

export function loadEqTarget(): EqTarget {
    try {
        return localStorage.getItem(LS_TARGET) === 'playback' ? 'playback' : 'input';
    } catch { return 'input'; }
}

export function saveEqTarget(t: EqTarget): void {
    try { localStorage.setItem(LS_TARGET, t); } catch { /* ignorar */ }
}

/**
 * EQ da reprodução. Mesma forma de retorno que useEq para que o
 * EqGraph/EqPresets possam ser reutilizados sem alteracoes.
 * `inputEq` fornece os metadados (frequencias, limites, presets personalizados).
 */
export function usePlaybackEq(
    wsRef: React.MutableRefObject<WebSocket | null>,
    inputEq: EqSettings,
    allowed: boolean = true,
) {
    const [saved] = useState(loadSaved);
    const [enabled, setEnabledState] = useState<boolean>(saved.enabled);
    const [gains, setGains] = useState<number[]>(saved.gains);

    // Aplicar ao circuito e persistir
    useEffect(() => {
        fx.setEqEnabled(enabled && allowed);
        fx.setEqGains(gains);
        try { localStorage.setItem(LS_KEY, JSON.stringify({ enabled, gains })); } catch { /* ignorar */ }
    }, [enabled, gains, allowed]);

    const clamp = useCallback(
        (v: number) => Math.max(inputEq.gain_min, Math.min(inputEq.gain_max, v)),
        [inputEq.gain_min, inputEq.gain_max],
    );

    const setGain = useCallback((index: number, value: number) => {
        setGains((prev) => {
            const next = [...prev];
            next[index] = clamp(value);
            return next;
        });
    }, [clamp]);

    const setAllGains = useCallback((g: number[]) => {
        if (g.length !== fx.PB_FREQUENCIES.length) return;
        setGains(g.map(clamp));
    }, [clamp]);

    const setEnabled = useCallback((v: boolean) => setEnabledState(v), []);
    const reset = useCallback(() => setGains(ZEROS()), []);
    const applyPreset = useCallback((g: number[]) => setAllGains(g), [setAllGains]);

    // Presets personalizados: lista partilhada no backend; o guardar envia
    // as bandas da reproducao (nao as da entrada).
    const saveCustomPreset = useCallback((name: string) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'save_eq_preset', name, gains_db: gains }));
        }
    }, [wsRef, gains]);

    const deleteCustomPreset = useCallback((name: string) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'delete_eq_preset', name }));
        }
    }, [wsRef]);

    const eq: EqSettings = { ...inputEq, enabled, gains_db: gains };

    return { eq, setGain, setAllGains, setEnabled, reset, applyPreset,
             saveCustomPreset, deleteCustomPreset, isConnected: true, lastError: null as string | null };
}
