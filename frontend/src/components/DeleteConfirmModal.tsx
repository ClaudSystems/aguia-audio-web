import React from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

interface DeleteConfirmModalProps {
    show: boolean;
    onCancel: () => void;
    onConfirm: () => void;
    title: string;
    message: string;
    warning: string;
    cancelLabel: string;
    confirmLabel: string;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
                                                                          show,
                                                                          onCancel,
                                                                          onConfirm,
                                                                          title,
                                                                          message,
                                                                          warning,
                                                                          cancelLabel,
                                                                          confirmLabel,
                                                                      }) => {
    if (!show) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
            <div className="bg-slate-900 border border-rose-500/40 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
                <div className="flex items-start justify-between">
                    <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center text-rose-400">
                        <AlertTriangle className="w-5 h-5" />
                    </div>
                    <button
                        onClick={onCancel}
                        className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div>
                    <h3 className="text-base font-bold text-white font-mono">{title}</h3>
                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{message}</p>
                    <div className="mt-3 p-2.5 rounded-lg bg-rose-950/40 border border-rose-800/40 text-[11px] font-mono text-rose-300 flex items-center gap-1.5">
                        <span>âš ï¸</span>
                        <span>{warning}</span>
                    </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                    <button
                        onClick={onCancel}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800 border border-slate-700 transition-colors cursor-pointer"
                    >
                        {cancelLabel}
                    </button>
                    <button
                        onClick={onConfirm}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 shadow-lg shadow-rose-600/30 flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{confirmLabel}</span>
                    </button>
                </div>
            </div>
        </div>
    );
};
