import { useState, useEffect, useCallback } from 'react';

export function useEula() {
    const [showEula, setShowEula] = useState<boolean>(false);
    const [isAccepted, setIsAccepted] = useState<boolean>(false);

    useEffect(() => {
        // Buscar do backend (persistente)
        fetch('http://127.0.0.1:8000/api/config')
            .then(r => r.json())
            .then(data => {
                if (data.eula_accepted) {
                    setIsAccepted(true);
                    setShowEula(false);
                } else {
                    setShowEula(true);
                }
            })
            .catch(() => {
                // Fallback para localStorage
                const accepted = localStorage.getItem('aguia_eula_accepted');
                if (accepted === 'true') {
                    setIsAccepted(true);
                    setShowEula(false);
                } else {
                    setShowEula(true);
                }
            });
    }, []);

    const acceptEula = useCallback(() => {
        // Guardar no backend
        fetch('http://127.0.0.1:8000/api/config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ eula_accepted: true }),
        }).catch(() => {});

        // Também guardar no localStorage
        localStorage.setItem('aguia_eula_accepted', 'true');
        setIsAccepted(true);
        setShowEula(false);
    }, []);

    const declineEula = useCallback(() => {
        setShowEula(true);
        setIsAccepted(false);
    }, []);

    return { showEula, isAccepted, acceptEula, declineEula };
}