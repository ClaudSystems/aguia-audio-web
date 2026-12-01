import { useState, useEffect, useCallback } from 'react';

const AD_INTERVAL_KEY = 'aguia_ad_last';
const INTERVAL_MS = 30 * 60 * 1000; // 30 minutos

export function useInterstitial(isPremium: boolean) {
    const [showProBanner, setShowProBanner] = useState(false);

    useEffect(() => {
        if (isPremium) {
            setShowProBanner(false);
            return;
        }

        setShowProBanner(true);

        const checkAndOpenAd = () => {
            const lastShown = localStorage.getItem(AD_INTERVAL_KEY);
            const now = Date.now();

            if (!lastShown || (now - parseInt(lastShown)) > INTERVAL_MS) {
                window.open('https://motionless-bus.com/oLpQ9N', '_blank');
                localStorage.setItem(AD_INTERVAL_KEY, now.toString());
            }
        };

        // Primeira verificação após 10 segundos
        const firstTimer = setTimeout(checkAndOpenAd, 10000);

        // Depois verifica a cada 5 minutos
        const interval = setInterval(checkAndOpenAd, 5 * 60 * 1000);

        return () => {
            clearTimeout(firstTimer);
            clearInterval(interval);
        };
    }, [isPremium]);

    return { showProBanner };
}