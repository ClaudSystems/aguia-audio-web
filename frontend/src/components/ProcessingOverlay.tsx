import { ProcessingProgress, Language } from '../types';
import { getTranslation } from '../i18n';

interface Props {
    progress: ProcessingProgress | null;
    language: Language;
}

export function ProcessingOverlay({ progress, language }: Props) {
    if (!progress || progress.phase === 'idle' || progress.phase === 'done') {
        return null;
    }

    const t = (key: Parameters<typeof getTranslation>[1]) =>
        getTranslation(language, key);

    const label = (() => {
        switch (progress.phase) {
            case 'recording':
                return t('processing_finalizing');
            case 'splitting':
                return t('processing_splitting');
            case 'saving':
                if (progress.total > 1) {
                    return t('processing_saving')
                        .replace('{current}', String(progress.current))
                        .replace('{total}', String(progress.total));
                }
                return t('processing_saving_single');
            case 'error':
                return t('processing_error');
            default:
                return t('processing_title');
        }
    })();

    const showBar = progress.total > 0;

    return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100]">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 max-w-md w-full mx-4">
                <h2 className="text-lg font-semibold mb-2 text-slate-100">
                    {t('processing_title')}
                </h2>
                <p className="text-sm text-slate-300 mb-4">{label}</p>

                {showBar ? (
                    <>
                        <div className="w-full bg-slate-800 rounded h-2 overflow-hidden">
                            <div
                                className="bg-emerald-500 h-2 transition-all duration-300"
                                style={{ width: `${progress.progress}%` }}
                            />
                        </div>
                        <p className="text-xs text-slate-400 mt-2 text-right">
                            {progress.progress}%
                        </p>
                    </>
                ) : (
                    <div className="w-full bg-slate-800 rounded h-2 overflow-hidden">
                        <div className="bg-emerald-500 h-2 animate-pulse w-1/2" />
                    </div>
                )}

                <p className="text-xs text-slate-500 mt-4">{t('processing_warning')}</p>
            </div>
        </div>
    );
}