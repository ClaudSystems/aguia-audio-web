import { useState, useEffect, useCallback } from 'react';

export function useEula() {
    const [showEula, setShowEula] = useState<boolean>(false);
    const [isAccepted, setIsAccepted] = useState<boolean>(false);

    useEffect(() => {
        fetch('http://127.0.0.1:8000/api/config')
            .then(r => r.json())
            .then(data => {
                if (data.eula_accepted === true) {
                    setIsAccepted(true);
                    setShowEula(false);
                } else {
                    setShowEula(true);
                }
            })
            .catch(() => {
                setShowEula(true);
            });
    }, []);

    const acceptEula = useCallback((sendLogs: boolean = true) => {
        // 1. Guardar aceitação do EULA
        fetch('http://127.0.0.1:8000/api/config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ eula_accepted: true }),
        }).catch(() => {});

        // 2. Guardar preferência de envio de logs (via WS não está disponível
        //    neste hook, então usamos o endpoint REST de settings)
        fetch('http://127.0.0.1:8000/api/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sendLogs }),
        }).catch(() => {});

        setIsAccepted(true);
        setShowEula(false);
    }, []);

    const declineEula = useCallback(() => {
        setShowEula(true);
        setIsAccepted(false);
    }, []);

    return {
        showEula,
        isAccepted,
        acceptEula,
        declineEula,
    };
}