/**
 * Fonte unica de verdade para precos e promocoes.
 * Alterar aqui reflete-se em toda a app.
 *
 * Licenca vitalicia do desktop: $50 (decidido 2026-12-10). A versao online
 * (recorder.kwanga.cc) e por assinatura mensal/anual, gerida no App Manager.
 * Promocao antiga (30%) terminada em 2026-12-09 com a subida de preco.
 */

export type Currency = 'USD' | 'MZN';

/** Data de fim da promocao (formato ISO, sem hora) */
export const PROMO_END_DATE = '2026-12-09T23:59:59';

/** Codigo do desconto no LemonSqueezy */
export const PROMO_CODE = 'AGUIA3MESES';

/** Desconto em percentagem */
export const PROMO_DISCOUNT_PERCENT = 30;

/** Precos base e promocionais por moeda */
export const PRICING = {
    USD: {
        base: 50,
        promo: 35,
        symbol: '$',
        format: (v: number) => `$${v.toFixed(2)}`,
    },
    MZN: {
        base: 3199,
        promo: 2239,
        symbol: 'MT',
        format: (v: number) => `${v} MT`,
    },
} as const;

/** Devolve a moeda com base no idioma do utilizador */
export function getCurrencyForLanguage(lang: string): Currency {
    return lang === 'pt' ? 'MZN' : 'USD';
}

/** Verifica se a promocao ainda esta ativa (baseado na data atual) */
export function isPromoActive(): boolean {
    try {
        const now = new Date();
        const end = new Date(PROMO_END_DATE);
        return now <= end;
    } catch {
        return false;
    }
}

/** Devolve o preco base formatado */
export function formatBasePrice(lang: string): string {
    const currency = getCurrencyForLanguage(lang);
    return PRICING[currency].format(PRICING[currency].base);
}

/** Devolve o preco promocional formatado */
export function formatPromoPrice(lang: string): string {
    const currency = getCurrencyForLanguage(lang);
    return PRICING[currency].format(PRICING[currency].promo);
}

/** Devolve o preco atual (promo se ativa, senao base) */
export function getCurrentPrice(lang: string): string {
    if (isPromoActive()) {
        return formatPromoPrice(lang);
    }
    return formatBasePrice(lang);
}

/** Devolve o preco original riscado (para mostrar ao lado do promo) */
export function getStrikethroughPrice(lang: string): string | null {
    if (!isPromoActive()) {
        return null;
    }
    return formatBasePrice(lang);
}
/**
 * Loja da Kwanga: pagina de compras com os planos (mensal / vitalicio) e precos
 * de cada app. Os avisos da app nao mostram precos, apenas levam para aqui.
 */
export const STORE_URL = 'https://loja.kwanga.cc';
