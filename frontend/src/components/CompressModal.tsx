import React, { useEffect, useMemo, useState } from 'react';
import { Lock, Minimize2, X } from 'lucide-react';

export type CompressFormat = 'mp3' | 'opus';

interface CompressModalProps {
    show: boolean;
    onClose: () => void;
    filename: string;
    sizeBytes: number;
    duration: number;
    hasProAccess: boolean;
    onOpenPremium: () => void;
    busy: boolean;
    onRun: (p: { format: CompressFormat; kbps: number; deleteOriginal: boolean }) => void;
    t: (key: string) => string;
}

// Limite do WhatsApp para áudio (16 MB) com margem.
const WHATSAPP_BYTES = 15 * 1024 * 1024;

interface Opcao {
    id: string;
    format: CompressFormat;
    kbps: number;
    label: string;
    hint: string;
    pro: boolean;
}

const mb = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export const CompressModal: React.FC<CompressModalProps> = ({
    show, onClose, filename, sizeBytes, duration, hasProAccess, onOpenPremium, busy, onRun, t,
}) => {
    const [escolha, setEscolha] = useState('whatsapp');
    const [deleteOriginal, setDeleteOriginal] = useState(false);

    // Qualidade que cabe no WhatsApp: MP3 com o bitrate que dá ~15 MB (32 a 128 kbps).
    const kbpsWhatsapp = useMemo(() => {
        if (!duration) return 64;
        const k = Math.floor((WHATSAPP_BYTES * 8) / duration / 1000);
        const passos = [128, 112, 96, 80, 64, 56, 48, 40, 32];
        return passos.find((p) => p <= k) ?? 32;
    }, [duration]);

    const opcoes: Opcao[] = useMemo(() => [
        { id: 'whatsapp', format: 'mp3', kbps: kbpsWhatsapp, label: t('compress_whatsapp'), hint: `MP3 ${kbpsWhatsapp} kbps`, pro: false },
        { id: 'mp3-128', format: 'mp3', kbps: 128, label: t('compress_mp3_good'), hint: 'MP3 128 kbps', pro: false },
        { id: 'mp3-64', format: 'mp3', kbps: 64, label: t('compress_mp3_small'), hint: 'MP3 64 kbps', pro: false },
        { id: 'opus-48', format: 'opus', kbps: 48, label: t('compress_opus_music'), hint: 'Opus 48 kbps', pro: true },
        { id: 'opus-24', format: 'opus', kbps: 24, label: t('compress_opus_voice'), hint: 'Opus 24 kbps', pro: true },
    ], [kbpsWhatsapp, t]);

    useEffect(() => {
        if (show) { setEscolha('whatsapp'); setDeleteOriginal(false); }
    }, [show]);

    if (!show) return null;

    const estimar = (kbps: number) => (duration > 0 ? (kbps * 1000 / 8) * duration : 0);
    const atual = opcoes.find((o) => o.id === escolha) ?? opcoes[0];
    const novo = estimar(atual.kbps);
    const ganha = sizeBytes > 0 && novo > 0 && novo < sizeBytes * 0.95;
    const bloqueada = atual.pro && !hasProAccess;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={onClose}>
            <div className="w-full max-w-md bg-slate-900 border border-sky-700/60 rounded-2xl p-6 space-y-4 shadow-2xl"
                 onClick={(e) => e.stopPropagation()}>
                <div className="flex items-start justify-between">
                    <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/40 flex items-center justify-center">
                        <Minimize2 className="w-5 h-5 text-sky-300" />
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-white" aria-label={t('edit_close')}>
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div>
                    <h3 className="text-base font-bold text-white font-mono">{t('compress_title')}</h3>
                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{t('compress_desc')}</p>
                    <p className="text-[11px] font-mono text-sky-300 mt-2 truncate">
                        {filename} · {sizeBytes > 0 ? mb(sizeBytes) : '?'}
                    </p>
                </div>

                <div className="space-y-2">
                    {opcoes.map((o) => (
                        <label key={o.id}
                               className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer ${escolha === o.id ? 'border-sky-400 bg-sky-500/10 text-white' : 'border-slate-700 text-slate-300'}`}>
                            <input type="radio" name="compress-op" checked={escolha === o.id} disabled={busy}
                                   onChange={() => setEscolha(o.id)} />
                            <span className="flex-1">
                                {o.label}
                                <span className="block text-[10px] text-slate-500 font-mono">{o.hint}</span>
                            </span>
                            {o.pro && !hasProAccess && <Lock className="w-3 h-3 text-amber-400" />}
                            <span className="font-mono text-[11px] text-slate-400">≈ {mb(estimar(o.kbps))}</span>
                        </label>
                    ))}
                </div>

                <p className={`text-[11px] font-mono ${ganha ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {duration <= 0
                        ? t('compress_wait')
                        : ganha
                            ? `${mb(sizeBytes)} → ≈ ${mb(novo)}`
                            : t('compress_no_gain')}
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
                    <button disabled={busy || duration <= 0 || !ganha}
                            onClick={() => (bloqueada ? onOpenPremium() : onRun({ format: atual.format, kbps: atual.kbps, deleteOriginal }))}
                            className="px-4 py-2 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white disabled:opacity-40">
                        {busy ? t('edit_working') : bloqueada ? 'Pro' : t('compress_run')}
                    </button>
                </div>
            </div>
        </div>
    );
};
