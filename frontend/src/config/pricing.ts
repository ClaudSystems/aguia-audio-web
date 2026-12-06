/**
 * Fonte unica de verdade para os precos do Pro.
 *
 * Modelo (decidido em 2026-12-06): assinatura MENSAL a metade do preco do
 * Spotify Premium Individual em cada regiao. A cobranca e as licencas sao do
 * App Manager: estes valores so mostram o preco e tem de bater com os planos
 * configurados no painel do App Manager.
 *
 * Precos do Spotify vistos em spotify.com/<pais>/premium a 2026-12-06:
 *   MZ, AO 3,29 US$ | BR R$ 23,90 | PT 8,99 € | ZA R 69,99 | US 12,99 $ | UK 12,99 £
 * Rever quando o Spotify mudar os precos.
 */

export type Region = 'MZ' | 'AO' | 'BR' | 'EU' | 'ZA' | 'UK' | 'US';

interface RegionPrice {
    /** Preco mensal do Spotify Premium Individual (referencia). */
    spotify: number;
    /** Preco mensal do Aguia Pro (metade do Spotify, arredondada a um preco redondo). */
    monthly: number;
    currency: 'USD' | 'MZN' | 'BRL' | 'EUR' | 'ZAR' | 'GBP';
}

export const PRICING: Record<Region, RegionPrice> = {
    // O Spotify cobra 3,29 US$ em Mocambique; metade (1,65 US$) mostrada em meticais.
    MZ: { spotify: 3.29, monthly: 105, currency: 'MZN' },
    AO: { spotify: 3.29, monthly: 1.65, currency: 'USD' },
    BR: { spotify: 23.9, monthly: 11.95, currency: 'BRL' },
    EU: { spotify: 8.99, monthly: 4.49, currency: 'EUR' },
    ZA: { spotify: 69.99, monthly: 34.99, currency: 'ZAR' },
    UK: { spotify: 12.99, monthly: 6.49, currency: 'GBP' },
    US: { spotify: 12.99, monthly: 6.49, currency: 'USD' },
};

const EURO_ZONES = new Set([
    'Europe/Lisbon', 'Atlantic/Madeira', 'Atlantic/Azores', 'Europe/Madrid', 'Atlantic/Canary',
    'Europe/Paris', 'Europe/Berlin', 'Europe/Rome', 'Europe/Amsterdam', 'Europe/Brussels',
    'Europe/Vienna', 'Europe/Dublin', 'Europe/Helsinki', 'Europe/Athens', 'Europe/Luxembourg',
    'Europe/Bratislava', 'Europe/Ljubljana', 'Europe/Tallinn', 'Europe/Riga', 'Europe/Vilnius',
    'Europe/Malta', 'Europe/Zagreb', 'Asia/Nicosia', 'Europe/Monaco',
]);

const EURO_COUNTRIES = new Set([
    'PT', 'ES', 'FR', 'DE', 'IT', 'NL', 'BE', 'AT', 'IE', 'FI', 'GR', 'LU', 'SK', 'SI',
    'EE', 'LV', 'LT', 'MT', 'HR', 'CY', 'MC',
]);

function regionFromCountry(cc: string): Region | null {
    const c = cc.toUpperCase();
    if (c === 'MZ' || c === 'AO' || c === 'BR' || c === 'ZA' || c === 'US') return c;
    if (c === 'GB' || c === 'UK') return 'UK';
    if (EURO_COUNTRIES.has(c)) return 'EU';
    return null;
}

function regionFromTimeZone(tz: string): Region | null {
    if (tz === 'Africa/Maputo') return 'MZ';
    if (tz === 'Africa/Luanda') return 'AO';
    if (tz === 'Africa/Johannesburg') return 'ZA';
    if (tz === 'Europe/London') return 'UK';
    if (EURO_ZONES.has(tz)) return 'EU';
    // Fusos do Brasil (America/Sao_Paulo, Manaus, Recife, Bahia, ...): todos os que so o Brasil usa.
    if (/^America\/(Sao_Paulo|Bahia|Fortaleza|Recife|Maceio|Belem|Manaus|Cuiaba|Campo_Grande|Porto_Velho|Boa_Vista|Rio_Branco|Araguaina|Santarem|Noronha|Eirunepe)$/.test(tz)) return 'BR';
    return null;
}

/**
 * Regiao do utilizador, so a partir do browser (sem pedidos a terceiros):
 * 1) fuso horario do sistema, 2) pais nos idiomas do browser (pt-MZ, pt-BR...),
 * 3) idioma da app (pt -> Mocambique, como antes), 4) EUA.
 */
export function detectRegion(lang?: string): Region {
    try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const r = tz ? regionFromTimeZone(tz) : null;
        if (r) return r;
    } catch { /* sem Intl */ }
    try {
        const langs = typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : [];
        for (const l of langs) {
            const cc = l.split('-')[1];
            const r = cc ? regionFromCountry(cc) : null;
            if (r) return r;
        }
    } catch { /* sem navigator */ }
    if (lang === 'pt') return 'MZ';
    return 'US';
}

export function formatPrice(region: Region): string {
    const p = PRICING[region];
    switch (p.currency) {
        case 'MZN': return `${p.monthly} MT`;
        case 'BRL': return `R$ ${p.monthly.toFixed(2).replace('.', ',')}`;
        case 'EUR': return `${p.monthly.toFixed(2).replace('.', ',')} €`;
        case 'ZAR': return `R ${p.monthly.toFixed(2).replace('.', ',')}`;
        case 'GBP': return `£${p.monthly.toFixed(2)}`;
        default: return `$${p.monthly.toFixed(2)}`;
    }
}

/** Preco mensal do Pro, formatado para a regiao do utilizador (ex.: "105 MT"). */
export function getCurrentPrice(lang: string): string {
    return formatPrice(detectRegion(lang));
}
