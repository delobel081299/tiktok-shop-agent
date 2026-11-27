const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const num = new Intl.NumberFormat("fr-FR");
const num1 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

/**
 * Compact numbers ("12,5 k", "1,2 M"). Implemented by hand: Intl's `notation: "compact"` output
 * differs between Node's and browsers' ICU data, which breaks React hydration.
 */
function compact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${num1.format(n / 1_000_000)}\u00a0M`;
  if (abs >= 1_000) return `${num1.format(n / 1_000)}\u00a0k`;
  return num1.format(n);
}

export const formatEuros = (cents: number) => eur.format(cents / 100);
export const formatEurosCompact = (cents: number) => `${compact(cents / 100)}\u00a0€`;
export const formatNumber = (n: number) => num.format(n);
export const formatCompact = (n: number) => compact(n);
/** 1500 bps → "15 %" */
export const formatBps = (bps: number) => `${num.format(bps / 100)} %`;
export const formatPercent = (ratio: number, digits = 1) =>
  `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: digits }).format(ratio * 100)} %`;

/** Commission in cents for a given GMV and rate (bps), rounded down like TikTok settlements. */
export const commissionFor = (gmvCents: number, bps: number) => Math.floor((gmvCents * bps) / 10_000);
