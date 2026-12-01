import React, { useEffect, useState } from 'react';
import { Scissors, X } from 'lucide-react';

export type EditOp = 'trim_start' | 'trim_end' | 'cut_middle' | 'split';

interface TrackEditorModalProps {
    show: boolean;
    onClose: () => void;
    filename: string;
    duration: number;
    currentTime: number;
    isPlaying: boolean;
    onSeek: (timeSec: number) => void;
    onTogglePlay: () => void;
    busy: boolean;
    onRun: (p: { op: EditOp; at: number; end?: number; deleteOriginal: boolean }) => void;
    t: (key: string) => string;
}

const fmt = (s: number): string => {
    if (!Number.isFinite(s) || s < 0) s = 0;
    const m = Math.floor(s / 60);
    const rest = s - m * 60;
    return `${m}:${rest.toFixed(1).padStart(4, '0')}`;
};

const parse = (txt: string): number | null => {
    const v = txt.trim().replace(',', '.');
    if (!v) return null;
    if (v.includes(':')) {
        const [m, s] = v.split(':');
        const mm = parseInt(m, 10);
        const ss = parseFloat(s);
        return Number.isFinite(mm) && Number.isFinite(ss) ? mm * 60 + ss : null;
    }
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : null;
};

const MIN = 0.5;
const EPS = 0.05;

export const TrackEditorModal: React.FC<TrackEditorModalProps> = ({
    show, onClose, filename, duration, currentTime, isPlaying, onSeek, onTogglePlay, busy, onRun, t,
}) => {
    const [op, setOp] = useState<EditOp>('trim_start');
    const [a, setA] = useState(0);
    const [b, setB] = useState(0);
    const [aTxt, setATxt] = useState('0:00.0');
    const [bTxt, setBTxt] = useState('0:00.0');
    const [deleteOriginal, setDeleteOriginal] = useState(false);
    const [previewEnd, setPreviewEnd] = useState<number | null>(null);

    const setAv = (v: number) => { const c = Math.max(0, Math.min(duration, v)); setA(c); setATxt(fmt(c)); };
    const setBv = (v: number) => { const c = Math.max(0, Math.min(duration, v)); setB(c); setBTxt(fmt(c)); };

    // Ao abrir: A na posicao atual, B 10 s depois
    useEffect(() => {
        if (!show) return;
        const start = Math.max(0, Math.min(duration, currentTime));
        setAv(start);
        setBv(Math.min(duration, start + 10));
        setDeleteOriginal(false);
        setPreviewEnd(null);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [show]);

    // Pre-escuta da zona A-B: pausa ao chegar a B
    useEffect(() => {
        if (previewEnd !== null && isPlaying && currentTime >= previewEnd) {
            onTogglePlay();
            setPreviewEnd(null);
        }
    }, [currentTime, previewEnd, isPlaying, onTogglePlay]);

    if (!show) return null;

    let valid = false;
    let summary = '';
    if (op === 'trim_start') {
        valid = a >= EPS && duration - a >= MIN;
        summary = fmt(duration - a);
    } else if (op === 'trim_end') {
        valid = a >= MIN && a <= duration - EPS;
        summary = fmt(a);
    } else if (op === 'cut_middle') {
        const kept = a + Math.max(0, duration - b);
        valid = a >= 0 && a < b && b <= duration && kept >= MIN;
        summary = fmt(kept);
    } else {
        valid = a >= MIN && duration - a >= MIN;
        summary = `${fmt(a)} + ${fmt(duration - a)}`;
    }

    const preview = () => {
        onSeek(a);
        setPreviewEnd(op === 'cut_middle' ? b : null);
        if (!isPlaying) onTogglePlay();
    };

    const radio = (value: EditOp, label: string) => (
        <label className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer ${op === value ? 'border-amber-400 bg-amber-500/10 text-white' : 'border-slate-700 text-slate-300'}`}>
            <input type="radio" name="edit-op" checked={op === value} disabled={busy} onChange={() => setOp(value)} />
            <span>{label}</span>
        </label>
    );

    const point = (label: string, value: number, txt: string, setTxt: (s: string) => void, setV: (n: number) => void) => (
        <div className="space-y-1">
            <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-amber-300 w-14">{label}</span>
                <input
                    value={txt}
                    disabled={busy}
                    onChange={(e) => setTxt(e.target.value)}
                    onBlur={() => { const p = parse(txt); if (p !== null) setV(p); else setTxt(fmt(value)); }}
                    className="w-20 px-2 py-1 rounded bg-slate-800 border border-slate-700 text-xs font-mono text-white"
                />
                <button type="button" disabled={busy} onClick={() => setV(currentTime)}
                        className="px-2 py-1 rounded text-[11px] border border-slate-600 text-slate-300 hover:bg-slate-800">
                    {t('edit_mark_now')}
                </button>
            </div>
            <input type="range" min={0} max={Math.max(duration, 0.1)} step={0.1} value={value} disabled={busy}
                   onChange={(e) => setV(parseFloat(e.target.value))} className="w-full" />
        </div>
    );

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
            <div className="bg-slate-900 border border-amber-500/40 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
                <div className="flex items-start justify-between">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-300">
                        <Scissors className="w-5 h-5" />
                    </div>
                    <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white">
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div>
                    <h3 className="text-base font-bold text-white font-mono">{t('edit_title')}</h3>
                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{t('edit_desc')}</p>
                    <p className="text-[11px] font-mono text-amber-300 mt-2 truncate">{filename} ({fmt(duration)})</p>
                </div>

                <div className="space-y-2">
                    {radio('trim_start', t('edit_op_trim_start'))}
                    {radio('trim_end', t('edit_op_trim_end'))}
                    {radio('cut_middle', t('edit_op_cut_middle'))}
                    {radio('split', t('edit_op_split'))}
                </div>

                <div className="space-y-3">
                    {point(t('edit_point_a'), a, aTxt, setATxt, setAv)}
                    {op === 'cut_middle' && point(t('edit_point_b'), b, bTxt, setBTxt, setBv)}
                    <button type="button" disabled={busy || duration <= 0} onClick={preview}
                            className="px-3 py-1.5 rounded-lg text-xs border border-slate-600 text-slate-200 hover:bg-slate-800">
                        {t('edit_preview')}
                    </button>
                </div>

                <p className={`text-[11px] font-mono ${valid ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {valid ? `${t('edit_result')}: ${summary}` : t('edit_invalid')}
                </p>

                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={deleteOriginal} disabled={busy}
                           onChange={(e) => setDeleteOriginal(e.target.checked)} />
                    <span>{t('edit_delete_original')}</span>
                </label>

                <div className="flex justify-end gap-2">
                    <button onClick={onClose} className="px-3 py-2 rounded-lg text-xs border border-slate-600 text-slate-300 hover:bg-slate-800">
                        {t('edit_close')}
                    </button>
                    <button disabled={!valid || busy}
                            onClick={() => onRun({ op, at: a, end: op === 'cut_middle' ? b : undefined, deleteOriginal })}
                            className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white disabled:opacity-40">
                        {busy ? t('edit_working') : t('edit_run')}
                    </button>
                </div>
            </div>
        </div>
    );
};
