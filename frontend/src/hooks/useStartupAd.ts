import { useState, useEffect, useCallback } from 'react';

const AD_LAST_SHOWN_KEY = 'aguia_ad_last_shown';
const AD_FREQUENCY_HOURS = 4;

// Links diretos
const AD_URLS = [
    'https://motionless-bus.com/oLpQ9N',  // HilltopAds
    'https://www.highperformanceformat.com/6037577/invoke.js',  // Adsterra
];

export function useStartupAd() {
    const [isPremium, setIsPremium] = useState<boolean>(false);

    useEffect(() => {
        const premiumStatus = localStorage.getItem('aguia_premium');
        setIsPremium(premiumStatus === 'true');
    }, []);

    const openAllAds = useCallback(() => {
        AD_URLS.forEach((url, index) => {
            setTimeout(() => {
                window.open(url, '_blank');
            }, index * 2000);
        });
    }, []);

    useEffect(() => {
        if (isPremium) return;

        const lastShown = localStorage.getItem(AD_LAST_SHOWN_KEY);
        const now = Date.now();

        if (!lastShown) {
            openAllAds();
            localStorage.setItem(AD_LAST_SHOWN_KEY, now.toString());
            return;
        }

        const elapsed = now - parseInt(lastShown);
        const hoursElapsed = elapsed / (1000 * 60 * 60);

        if (hoursElapsed >= AD_FREQUENCY_HOURS) {
            openAllAds();
            localStorage.setItem(AD_LAST_SHOWN_KEY, now.toString());
        }
    }, [isPremium, openAllAds]);

    return {
        isPremium,
    };
}