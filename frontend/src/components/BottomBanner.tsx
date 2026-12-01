import React from 'react';

interface BottomBannerProps {
    isPremium: boolean;
    advertisingLabel: string;
}

// Links diretos dos anúncios
const AD_URLS = [
    'https://motionless-bus.com/oLpQ9N',  // HilltopAds
    'https://www.highperformanceformat.com/6037577/invoke.js',  // Adsterra
];

export const BottomBanner: React.FC<BottomBannerProps> = ({ isPremium, advertisingLabel }) => {
    if (isPremium) return null;

    const openAds = () => {
        AD_URLS.forEach((url, index) => {
            setTimeout(() => {
                window.open(url, '_blank');
            }, index * 2000); // 2 segundos entre cada
        });
    };

    return (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-slate-900/95 border-t border-slate-800 backdrop-blur-xl">
            <div className="max-w-7xl mx-auto flex items-center justify-center py-2">
                <button
                    onClick={openAds}
                    className="px-4 py-2 rounded-lg bg-slate-800/60 hover:bg-slate-700 text-xs text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                    {advertisingLabel}
                </button>
            </div>
        </div>
    );
};