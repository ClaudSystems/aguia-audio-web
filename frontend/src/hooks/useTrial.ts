import { useState, useEffect, useCallback } from 'react';

const API_URL = 'http://127.0.0.1:8000';
const LEGACY_TRIAL_KEY = 'aguia_trial_start';

interface TrialStatus {
    active: boolean;
    started: boolean;
    days_remaining: number;
    trial_start?: number;
    trial_duration_days?: number;
}

export function useTrial() {
    const [isTrialActive, setIsTrialActive] = useState<boolean>(false);
    const [daysRemaining, setDaysRemaining] = useState<number>(0);
    const [isLoading, setIsLoading] = useState<boolean>(true);

    const fetchTrialStatus = useCallback(async (): Promise<TrialStatus | null> => {
        try {
            const response = await fetch(`${API_URL}/api/trial/status`);
            if (!response.ok) return null;
            return await response.json();
        } catch (error) {
            console.warn('[TRIAL] Erro ao obter status:', error);
            return null;
        }
    }, []);

    const startTrial = useCallback(async (): Promise<boolean> => {
        try {
            const response = await fetch(`${API_URL}/api/trial/start`, {
                method: 'POST',
            });
            const data = await response.json();
            return data.started === true || data.trial_start !== undefined;
        } catch (error) {
            console.warn('[TRIAL] Erro ao iniciar:', error);
            return false;
        }
    }, []);

    // Inicialização: migrar localStorage → backend (1ª vez)
    useEffect(() => {
        const init = async () => {
            setIsLoading(true);

            // 1. Verificar trial no backend
            let status = await fetchTrialStatus();

            // 2. Migração: se localStorage tem trial e backend não sabe, migrar
            const legacyStart = localStorage.getItem(LEGACY_TRIAL_KEY);
            if (legacyStart && (!status || !status.started)) {
                console.log('[TRIAL] A migrar trial do localStorage para o backend...');
                try {
                    // Iniciar trial no backend (o backend vai marcar como iniciado agora,
                    // perdendo o tempo já decorrido — aceitável para migração)
                    const ok = await startTrial();
                    if (ok) {
                        // Limpar localStorage após migrar com sucesso
                        localStorage.removeItem(LEGACY_TRIAL_KEY);
                        console.log('[TRIAL] Migração concluída. localStorage limpo.');
                        status = await fetchTrialStatus();
                    }
                } catch (e) {
                    console.warn('[TRIAL] Erro na migração:', e);
                }
            }

            // 3. Se nem backend nem localStorage têm trial → iniciar automaticamente
            if (!status || !status.started) {
                console.log('[TRIAL] Sem trial. A iniciar automaticamente...');
                const ok = await startTrial();
                if (ok) {
                    status = await fetchTrialStatus();
                }
            }

            // 4. Aplicar estado
            if (status) {
                setIsTrialActive(status.active);
                setDaysRemaining(status.days_remaining);
            }

            setIsLoading(false);
        };

        init();
    }, [fetchTrialStatus, startTrial]);

    // Refresh periódico (a cada 5 min) para atualizar dias restantes
    useEffect(() => {
        const interval = setInterval(async () => {
            const status = await fetchTrialStatus();
            if (status) {
                setIsTrialActive(status.active);
                setDaysRemaining(status.days_remaining);
            }
        }, 5 * 60 * 1000);

        return () => clearInterval(interval);
    }, [fetchTrialStatus]);

    return {
        isTrialActive,
        daysRemaining,
        isLoading,
        startTrial,
        refetch: fetchTrialStatus,
    };
}