import React, { useState } from 'react';
import { Crown, Check, X, Key, AlertCircle, Loader, Smartphone, Wallet, Gift, WifiOff, LogOut } from 'lucide-react';
import { getCurrentPrice, getStrikethroughPrice, isPromoActive, PROMO_CODE } from '../config/pricing';
import type { LicenseInfo } from '../hooks/usePremium';

const LEGACY_CHECKOUT = 'https://mocambique.lemonsqueezy.com/checkout/buy/e726a6ee-af17-485a-bfc2-580eff9c3068?checkout[discount_code]=AGUIA3MESES';

function formatDate(ts: number | null | undefined, language: string): string {
    if (!ts) return '';
    try {
        return new Date(ts * 1000).toLocaleDateString(language || 'pt');
    } catch {
        return new Date(ts * 1000).toISOString().slice(0, 10);
    }
}

interface PremiumModalProps {
    show: boolean;
    onClose: () => void;
    /** true = ativada; string = mensagem do servidor para mostrar; false = erro genérico. */
    onActivate: (licenseKey: string) => Promise<boolean | string> | boolean | string;
    /** Estado da licença do App Manager (null quando a integração está desligada). */
    license?: LicenseInfo | null;
    /** "Desativar neste computador". */
    onDeactivate?: () => Promise<true | string>;
    language: string;
    title: string;
    activateLabel: string;
    closeLabel: string;
    licensePlaceholder: string;
    lifetimeLabel: string;
    oneTimePaymentLabel: string;
    buyProLabel: string;
    haveLicenseLabel: string;
    activatingLabel: string;
    licenseActivatedLabel: string;
    licenseInvalidLabel: string;
    licenseErrorLabel: string;
    insertLicenseLabel: string;
    benefit1: string;
    benefit2: string;
    benefit3: string;
    benefit4: string;
    // M-Pesa
    mpesaTitle: string;
    mpesaInfo: string;
    showMpesa: boolean;
    // eMola
    emolaTitle: string;
    emolaInfo: string;
    showEmola: boolean;
}

export const PremiumModal: React.FC<PremiumModalProps> = ({
                                                              show,
                                                              onClose,
                                                              onActivate,
                                                              license,
                                                              onDeactivate,
                                                              language,
                                                              title,
                                                              activateLabel,
                                                              closeLabel,
                                                              licensePlaceholder,
                                                              lifetimeLabel,
                                                              oneTimePaymentLabel,
                                                              buyProLabel,
                                                              haveLicenseLabel,
                                                              activatingLabel,
                                                              licenseActivatedLabel,
                                                              licenseInvalidLabel,
                                                              licenseErrorLabel,
                                                              insertLicenseLabel,
                                                              benefit1,
                                                              benefit2,
                                                              benefit3,
                                                              benefit4,
                                                              mpesaTitle,
                                                              mpesaInfo,
                                                              showMpesa,
                                                              emolaTitle,
                                                              emolaInfo,
                                                              showEmola,
                                                          }) => {
    const [licenseKey, setLicenseKey] = useState('');
    const [isActivating, setIsActivating] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error' | null; text: string }>({ type: null, text: '' });
    const [copied, setCopied] = useState(false);
    const [isDeactivating, setIsDeactivating] = useState(false);
    // Loja do App Manager quando a app já está ligada a ele; senão, o checkout antigo.
    const storeUrl = license?.store_url ?? null;
    const hasPaidLicense = !!license && license.active && license.pro && !license.trial;
    // Versão online: assinatura mensal ou anual em vez da licença vitalícia.
    const plans = license?.plans ?? null;
    const precoPlano = (p: { mzn: number; usd: number }) =>
        language === 'pt' ? `${p.mzn} MT` : `$${p.usd.toFixed(2)}`;

    const handleDeactivate = async () => {
        if (!onDeactivate) return;
        setIsDeactivating(true);
        setMessage({ type: null, text: '' });
        const r = await onDeactivate();
        setIsDeactivating(false);
        setMessage(r === true
            ? { type: 'success', text: 'Licença desativada neste computador. Pode ativá-la noutro PC.' }
            : { type: 'error', text: r });
    };

    const handleCopyCode = async () => {
        try {
            await navigator.clipboard.writeText(PROMO_CODE);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            console.error('Erro ao copiar:', err);
        }
    };

    if (!show) return null;

    const benefits = [benefit1, benefit2, benefit3, benefit4];

    const handleActivate = async () => {
        if (!licenseKey.trim()) {
            setMessage({ type: 'error', text: insertLicenseLabel });
            return;
        }

        setIsActivating(true);
        setMessage({ type: null, text: '' });

        try {
            const result = await onActivate(licenseKey);

            if (result === true) {
                setMessage({ type: 'success', text: licenseActivatedLabel });
                setTimeout(() => {
                    onClose();
                }, 1500);
            } else if (typeof result === 'string' && result) {
                setMessage({ type: 'error', text: result });
            } else {
                setMessage({ type: 'error', text: licenseInvalidLabel });
            }
        } catch (error) {
            setMessage({ type: 'error', text: licenseErrorLabel });
        } finally {
            setIsActivating(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[150] bg-slate-950/95 backdrop-blur-xl flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
                {/* Header */}
                <div className="bg-gradient-to-r from-amber-500/20 to-yellow-500/20 px-6 py-4 border-b border-amber-500/20">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-600 flex items-center justify-center shrink-0">
                            <Crown className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-amber-300">{title}</h2>
                            <p className="text-xs text-amber-400/70">{plans ? 'Assinatura mensal ou anual' : lifetimeLabel}</p>
                        </div>
                    </div>
                </div>

                {/* Content */}
                <div className="p-6 space-y-4">
                    {license?.needs_internet && (
                        <div className="p-3 rounded-lg text-xs flex items-center gap-2 bg-amber-500/10 border border-amber-500/30 text-amber-300">
                            <WifiOff className="w-4 h-4 shrink-0" />
                            <span>Ligue-se à internet para manter a licença.</span>
                        </div>
                    )}
                    {!license?.active && license?.last_error_message && (
                        <div className="p-3 rounded-lg text-xs flex items-center gap-2 bg-rose-500/10 border border-rose-500/30 text-rose-300">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{license.last_error_message}</span>
                        </div>
                    )}

                    {hasPaidLicense ? (
                        <div className="space-y-3">
                            <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-xl p-4 space-y-1 text-sm text-emerald-200">
                                <div className="flex items-center gap-2 font-bold text-emerald-300">
                                    <Check className="w-4 h-4" /> {plans ? 'Assinatura ativa nesta conta' : 'Licença ativa neste computador'}
                                </div>
                                {license!.policy && <div>Plano: <span className="font-mono">{license!.policy}</span></div>}
                                <div>
                                    Válida até: {license!.license_expires_at ? formatDate(license!.license_expires_at, language) : 'sem fim (vitalícia)'}
                                </div>
                                {license!.renew_url && (
                                    <button onClick={() => window.open(license!.renew_url!, '_blank')}
                                        className="mt-1 underline text-emerald-300 hover:text-emerald-100 cursor-pointer">
                                        Pagar mais um período
                                    </button>
                                )}
                                {license!.key_hint && <div>Chave: <span className="font-mono">AGUIA-…{license!.key_hint}</span></div>}
                            </div>
                            {onDeactivate && (
                                <button
                                    onClick={handleDeactivate}
                                    disabled={isDeactivating}
                                    className="w-full py-2 px-4 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:bg-slate-700 transition-all text-sm font-semibold cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                                >
                                    {isDeactivating ? <Loader className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
                                    {plans ? 'Tirar a chave desta conta' : 'Desativar neste computador'}
                                </button>
                            )}
                        </div>
                    ) : (<>
                    <div className="space-y-2">
                        {benefits.map((benefit, index) => (
                            <div key={index} className="flex items-center gap-2 text-sm text-slate-300">
                                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                                <span>{benefit}</span>
                            </div>
                        ))}
                    </div>

                    {plans ? (
                        <>
                            {!license?.active && license?.renew_url && (
                                <button
                                    onClick={() => window.open(license.renew_url!, '_blank')}
                                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-bold text-sm cursor-pointer"
                                >
                                    Renovar a minha assinatura
                                </button>
                            )}
                            <div className="grid grid-cols-2 gap-3 py-2">
                                {plans.map((p) => (
                                    <button
                                        key={p.id}
                                        onClick={() => window.open(storeUrl ?? LEGACY_CHECKOUT, '_blank')}
                                        className="rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 p-3 text-center cursor-pointer transition-all"
                                    >
                                        <div className="text-xs font-semibold text-amber-300">{p.nome}</div>
                                        <div className="text-2xl font-black text-white">{precoPlano(p)}</div>
                                        <div className="text-xs text-slate-400">por {p.periodo}</div>
                                    </button>
                                ))}
                            </div>
                            <p className="text-xs text-slate-400 text-center">
                                Escolha o plano e pague com e-Mola, M-Pesa ou PayPal. Recebe uma chave AGUIA-…: cole-a em baixo para ativar nesta conta.
                            </p>
                        </>
                    ) : (<>
                    {/* Price block */}
                    <div className="text-center py-4">
                        <div className="flex items-center gap-3 justify-center flex-wrap">
                            {isPromoActive() && getStrikethroughPrice(language) && (
                                <span className="text-lg text-slate-500 line-through">
                                    {getStrikethroughPrice(language)}
                                </span>
                            )}
                            <span className="text-3xl font-black text-white">
                                {getCurrentPrice(language)}
                            </span>
                            <span className="text-sm text-slate-400">
                                / {oneTimePaymentLabel}
                            </span>
                        </div>

                        {isPromoActive() && (
                            <div className="mt-3 flex items-center justify-center gap-2 bg-emerald-950/30 border border-emerald-500/30 rounded-lg px-3 py-2">
                                <span className="text-xs text-emerald-300">
                                    Promo 30% · código:
                                </span>
                                <code className="text-xs font-mono font-bold text-emerald-200 bg-emerald-900/40 px-2 py-0.5 rounded">
                                    {PROMO_CODE}
                                </code>
                                <button
                                    onClick={handleCopyCode}
                                    className="text-xs font-semibold text-emerald-300 hover:text-emerald-100 transition-colors cursor-pointer px-2 py-0.5 rounded bg-emerald-800/40 hover:bg-emerald-700/60"
                                    title="Copiar código"
                                >
                                    {copied ? '✓ Copiado' : 'Copiar'}
                                </button>
                            </div>
                        )}
                    </div>

                    <button
                        onClick={() => window.open(storeUrl ?? LEGACY_CHECKOUT, '_blank')}
                        className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-600 hover:from-amber-400 hover:to-yellow-500 text-white font-bold text-sm shadow-lg shadow-amber-500/30 active:scale-98 transition-all cursor-pointer"
                    >
                        {buyProLabel} - {getCurrentPrice(language)}
                    </button>

                    </>)}

                    {/* Métodos de pagamento móvel (M-Pesa + eMola) — TEMPORARIAMENTE OCULTO */}
                    {false && (showMpesa || showEmola) && (
                        <div className="space-y-3">
                            {showMpesa && (
                                <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-xl p-4 space-y-2">
                                    <div className="flex items-center gap-2 text-emerald-400">
                                        <Smartphone className="w-4 h-4" />
                                        <span className="text-sm font-bold">{mpesaTitle}</span>
                                    </div>
                                    <p className="text-xs text-emerald-300/80 leading-relaxed">
                                        {mpesaInfo}
                                    </p>
                                </div>
                            )}

                            {showEmola && (
                                <div className="bg-orange-950/30 border border-orange-500/30 rounded-xl p-4 space-y-2">
                                    <div className="flex items-center gap-2 text-orange-400">
                                        <Wallet className="w-4 h-4" />
                                        <span className="text-sm font-bold">{emolaTitle}</span>
                                    </div>
                                    <p className="text-xs text-orange-300/80 leading-relaxed">
                                        {emolaInfo}
                                    </p>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="space-y-2">
                        <label className="text-xs text-slate-400 flex items-center gap-1.5">
                            <Key className="w-3.5 h-3.5" />
                            {haveLicenseLabel}
                        </label>
                        <input
                            type="text"
                            value={licenseKey}
                            onChange={(e) => setLicenseKey(e.target.value)}
                            placeholder={licensePlaceholder}
                            className="w-full px-3 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500/50"
                        />
                        <button
                            onClick={handleActivate}
                            disabled={isActivating}
                            className="w-full py-2 px-4 rounded-lg bg-amber-500/20 border border-amber-500/30 text-amber-300 hover:bg-amber-500/30 transition-all text-sm font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isActivating ? (
                                <span className="flex items-center justify-center gap-2">
                                    <Loader className="w-4 h-4 animate-spin" />
                                    {activatingLabel}
                                </span>
                            ) : (
                                activateLabel
                            )}
                        </button>
                        {license?.redeem_url && (
                            <button
                                onClick={() => window.open(license.redeem_url, '_blank')}
                                className="w-full py-1 text-xs text-slate-400 hover:text-amber-300 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                            >
                                <Gift className="w-3.5 h-3.5" />
                                Tenho um voucher de revendedor
                            </button>
                        )}
                    </div>
                    </>)}

                    {message.text && (
                        <div className={`p-3 rounded-lg text-sm flex items-center gap-2 ${
                            message.type === 'success'
                                ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-300'
                                : 'bg-rose-500/10 border border-rose-500/30 text-rose-300'
                        }`}>
                            {message.type === 'success' ? (
                                <Check className="w-4 h-4 shrink-0" />
                            ) : (
                                <AlertCircle className="w-4 h-4 shrink-0" />
                            )}
                            <span>{message.text}</span>
                        </div>
                    )}
                </div>

                <div className="px-6 py-3 border-t border-slate-800">
                    <button
                        onClick={onClose}
                        className="w-full py-2 text-xs text-slate-500 hover:text-slate-300 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                    >
                        <X className="w-3.5 h-3.5" />
                        {closeLabel}
                    </button>
                </div>
            </div>
        </div>
    );
};