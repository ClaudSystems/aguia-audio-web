import React, { useEffect, useState } from 'react';

export const Footer: React.FC = () => {
    const [version, setVersion] = useState<string>('...');

    useEffect(() => {
        fetch('http://127.0.0.1:8000/api/version')
            .then(r => r.json())
            .then(data => {
                if (data && data.version) {
                    setVersion(data.version);
                }
            })
            .catch(() => {
                // Se falhar, mantém o fallback
            });
    }, []);

    return (
        <footer className="border-t border-slate-800/60 bg-slate-950/80 py-4 px-4 mt-auto">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-xs text-slate-500">
                    <span className="font-semibold text-slate-400">Águia Audio Recorder</span>
                    {' '}— v{version}
                </div>
                <div className="text-xs text-slate-500">
                    © 2026 Águia Audio Recorder. Todos os direitos reservados.
                </div>
            </div>
        </footer>
    );
};