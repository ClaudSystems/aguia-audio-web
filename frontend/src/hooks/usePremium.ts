import { useState, useEffect, useCallback } from 'react';

const API_URL = 'http://127.0.0.1:8000';

/** Estado da licença do App Manager, como o backend o devolve em /api/premium/status → license. */
export interface LicenseInfo {
    active: boolean;
    pro: boolean;
    reason: string | null;
    policy: string | null;
    trial: boolean;
    entitlements: string[];
    license_expires_at: number | null;
    certificate_expires_at: number | null;
    key_hint: string | null;
    needs_internet: boolean;
    last_error: string | null;
    last_error_message: string | null;
    store_url: string;
    redeem_url: string;
    /** Versão online: planos de assinatura (mensal/anual) e link para pagar mais um período. */
    plans?: { id: string; nome: string; periodo: string; mzn: number; usd: number }[];
    renew_url?: string | null;
}

export function usePremium() {
    const [isPremium, setIsPremium] = useState<boolean>(false);
    const [showPremiumModal, setShowPremiumModal] = useState<boolean>(false);
    const [isActivating, setIsActivating] = useState<boolean>(false);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [license, setLicense] = useState<LicenseInfo | null>(null);

    // Verificar estado premium no backend
    const refreshStatus = useCallback(() => {
        return fetch(`${API_URL}/api/premium/status`)
            .then(r => r.json())
            .then(data => {
                setIsPremium(data.is_premium === true);
                setLicense(data.license ?? null);
            })
            .catch(() => {
                setIsPremium(false);
            })
            .finally(() => setIsLoading(false));
    }, []);

    useEffect(() => {
        refreshStatus();
    }, [refreshStatus]);

    /** true = ativada; string = mensagem de erro do servidor para mostrar ao cliente; false = erro genérico. */
    const activatePremium = useCallback(async (licenseKey: string): Promise<boolean | string> => {
        setIsActivating(true);

        try {
            const response = await fetch(`${API_URL}/api/premium/activate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ license_key: licenseKey.trim() }),
            });

            const data = await response.json();

            if (data.success) {
                setIsPremium(true);
                setShowPremiumModal(false);
                refreshStatus();
                return true;
            }

            console.warn('[PREMIUM] Ativacao falhou:', data.error);
            // Erros do App Manager trazem um código e uma mensagem em português própria para o cliente
            return data.code && typeof data.error === 'string' ? data.error : false;
        } catch (error) {
            console.error('[PREMIUM] Erro ao ativar:', error);
            return false;
        } finally {
            setIsActivating(false);
        }
    }, [refreshStatus]);

    /** "Desativar neste computador": liberta o lugar para usar a licença noutro PC. */
    const deactivatePremium = useCallback(async (): Promise<true | string> => {
        try {
            const response = await fetch(`${API_URL}/api/premium/deactivate`, { method: 'POST' });
            const data = await response.json();
            await refreshStatus();
            return data.success ? true : (data.error || 'Erro ao desativar');
        } catch {
            return 'Sem ligação à aplicação';
        }
    }, [refreshStatus]);

    const openPremiumModal = useCallback(() => setShowPremiumModal(true), []);
    const closePremiumModal = useCallback(() => setShowPremiumModal(false), []);

    return {
        isPremium,
        isLoading,
        showPremiumModal,
        activatePremium,
        openPremiumModal,
        closePremiumModal,
        isActivating,
        license,
        deactivatePremium,
        refreshStatus,
    };
}