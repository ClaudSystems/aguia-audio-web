import React from 'react';
import { Power, AlertTriangle, Save, Trash2, X, Radio } from 'lucide-react';
import { Language } from '../types';
import { getTranslation } from '../i18n';

export type ShutdownAction = 'shutdown' | 'discard' | 'save' | 'close_window';

interface ShutdownModalProps {
    show: boolean;
    isRecording: boolean;
    onCancel: () => void;
    onConfirm: (action: ShutdownAction) => void;
    language: Language;
}

export const ShutdownModal: React.FC<ShutdownModalProps> = ({
                                                                show,
                                                                isRecording,
                                                                onCancel,
                                                                onConfirm,
                                                                language,
                                                            }) => {
    if (!show) return null;

    return (
        <div className="fixed inset-0 z-[250] bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
                {/* Header */}
                <div className="bg-gradient-to-r from-rose-500/20 to-red-600/20 px-5 py-4 border-b border-rose-500/20 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-red-600 flex items-center justify-center shrink-0">
                        <Power className="w-5 h-5 text-white" />
                    </div>
                    <div className="flex-1">
                        <h2 className="text-base font-bold text-rose-200">
                            {isRecording
                                ? getTranslation(language, 'shutdown_recording_title')
                                : getTranslation(language, 'shutdown_app_title')}
                        </h2>
                        <p className="text-xs text-rose-300/70">
                            {isRecording
                                ? getTranslation(language, 'shutdown_recording_subtitle')
                                : getTranslation(language, 'shutdown_app_subtitle')}
                        </p>
                    </div>
                </div>

                {/* Content */}
                <div className="p-5 space-y-4">
                    {isRecording ? (
                        <>
                            {/* Aviso */}
                            <div className="flex items-start gap-2.5 bg-amber-950/30 border border-amber-500/30 rounded-xl px-3 py-3">
                                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                                <p className="text-xs text-amber-200 leading-relaxed">
                                    {getTranslation(language, 'shutdown_recording_warning')}
                                </p>
                            </div>

                            {/* Botões */}
                            <div className="space-y-2">
                                {/* Fechar janela (gravar em background) — DESTAQUE */}
                                <button
                                    onClick={() => onConfirm('close_window')}
                                    className="w-full flex items-start gap-3 py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-sm font-bold cursor-pointer transition-all shadow-lg shadow-cyan-600/20 text-left"
                                >
                                    <Radio className="w-5 h-5 shrink-0 mt-0.5" />
                                    <div className="flex-1">
                                        <div>{getTranslation(language, 'shutdown_close_window')}</div>
                                        <div className="text-[10px] font-normal opacity-80 mt-0.5 leading-tight">
                                            {getTranslation(language, 'shutdown_close_window_hint_recording')}
                                        </div>
                                    </div>
                                </button>

                                {/* Salvar e Desligar */}
                                <button
                                    onClick={() => onConfirm('save')}
                                    className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 text-sm font-bold cursor-pointer transition-all border border-emerald-700/50"
                                >
                                    <Save className="w-4 h-4" />
                                    {getTranslation(language, 'shutdown_save')}
                                </button>

                                {/* Descartar e Desligar */}
                                <button
                                    onClick={() => onConfirm('discard')}
                                    className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-rose-300 text-sm font-bold cursor-pointer transition-all border border-rose-800/40"
                                >
                                    <Trash2 className="w-4 h-4" />
                                    {getTranslation(language, 'shutdown_discard')}
                                </button>

                                {/* Cancelar */}
                                <button
                                    onClick={onCancel}
                                    className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 text-sm font-semibold cursor-pointer transition-all border border-slate-700"
                                >
                                    <X className="w-4 h-4" />
                                    {getTranslation(language, 'cancel')}
                                </button>
                            </div>
                        </>
                    ) : (
                        <>
                            {/* Confirmação simples */}
                            <p className="text-sm text-slate-400 leading-relaxed">
                                {getTranslation(language, 'shutdown_app_subtitle')}:
                            </p>

                            {/* Botões */}
                            <div className="space-y-2">
                                {/* Fechar janela (backend continua) */}
                                <button
                                    onClick={() => onConfirm('close_window')}
                                    className="w-full flex items-start gap-3 py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-sm font-bold cursor-pointer transition-all shadow-lg shadow-cyan-600/20 text-left"
                                >
                                    <Radio className="w-5 h-5 shrink-0 mt-0.5" />
                                    <div className="flex-1">
                                        <div>{getTranslation(language, 'shutdown_close_window')}</div>
                                        <div className="text-[10px] font-normal opacity-80 mt-0.5 leading-tight">
                                            {getTranslation(language, 'shutdown_close_window_hint_idle')}
                                        </div>
                                    </div>
                                </button>

                                {/* Desligar tudo */}
                                <button
                                    onClick={() => onConfirm('shutdown')}
                                    className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white text-sm font-bold cursor-pointer transition-all shadow-lg shadow-rose-600/20"
                                >
                                    <Power className="w-4 h-4" />
                                    {getTranslation(language, 'shutdown_app')}
                                </button>

                                {/* Cancelar */}
                                <button
                                    onClick={onCancel}
                                    className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 text-sm font-semibold cursor-pointer transition-all border border-slate-700"
                                >
                                    <X className="w-4 h-4" />
                                    {getTranslation(language, 'cancel')}
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};