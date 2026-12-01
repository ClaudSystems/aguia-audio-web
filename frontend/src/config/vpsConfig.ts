/**
 * Configuração da VPS para telemetria, licenciamento e controle remoto
 * Servidor: aguia.cinovate.co.mz
 */
export const VPS_CONFIG = {
    baseUrl: 'https://aguia.cinovate.co.mz',
    apiKey: 'aguia-secret-key-2024',
    version: '1.0.0',
    lemonsqueezyUrl: 'https://mocambique.lemonsqueezy.com/checkout/buy/e726a6ee-af17-485a-bfc2-580eff9c3068',
    endpoints: {
        health: '/health',
        reportError: '/api/report-error',
        telemetry: '/api/telemetry',
        announcements: '/api/announcements',
        latestVersion: '/api/latest-version',
        activateLicense: '/api/activate',
        banner: '/ads/banner',
    },
    timeout: 10000,
};