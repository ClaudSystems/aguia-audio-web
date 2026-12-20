/**
 * Os precos nao ficam no codigo da app: vivem nos planos do App Manager e
 * aparecem so na loja. A app apenas leva o cliente para la.
 */

/**
 * Loja da Kwanga: pagina de compras com os planos (mensal / vitalicio) e precos
 * de cada app. Os avisos da app nao mostram precos, apenas levam para aqui.
 */
export const STORE_URL = 'https://loja.kwanga.cc';

/** Pagina de pagamento do App Manager (e-Mola, M-Pesa, PayPal, cartao). */
const APP_MANAGER_COMPRAR = 'https://appmanager.kwanga.cc/comprar/';

/**
 * Onde comprar: a pagina de pagamento do App Manager que o backend indica
 * (AM_LOJA_URL na versao online), ou a loja da Kwanga se nao vier nenhuma
 * ou se vier um endereco antigo.
 */
export function buyUrl(storeUrl?: string | null): string {
    return storeUrl && storeUrl.startsWith(APP_MANAGER_COMPRAR) ? storeUrl : STORE_URL;
}
