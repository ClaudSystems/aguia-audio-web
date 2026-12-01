import { useEffect, useState } from 'react';
import { AudioTelemetry } from '../types';
import * as fx from '../services/playbackFx';

const IDLE: AudioTelemetry = {
    db: -60, peakDb: -60, leftDb: -60, rightDb: -60,
    isSilence: false, silenceProgress: 0, isClipping: false,
};

/** Telemetria do som que esta a tocar (apos EQ). Atualiza ~30 fps enquanto `active`. */
export function usePlaybackTelemetry(active: boolean): AudioTelemetry {
    const [t, setT] = useState<AudioTelemetry>(IDLE);

    useEffect(() => {
        if (!active) {
            setT(IDLE);
            return;
        }
        const id = window.setInterval(() => {
            const r = fx.readTelemetry();
            if (r) setT(r);
        }, 33);
        return () => window.clearInterval(id);
    }, [active]);

    return t;
}
