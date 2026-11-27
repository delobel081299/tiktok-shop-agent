const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const eurCompact = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", notation: "compact", maximumFractionDigits: 1 });
const num = new Intl.NumberFormat("fr-FR");
const numCompact = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 });

export const formatEuros = (cents: number) => eur.format(cents / 100);
export const formatEurosCompact = (cents: number) => eurCompact.format(cents / 100);
export const formatNumber = (n: number) => num.format(n);
export const formatCompact = (n: number) => numCompact.format(n);
/** 1500 bps → "15 %" */
export const formatBps = (bps: number) => `${num.format(bps / 100)} %`;
export const formatPercent = (ratio: number, digits = 1) =>
  `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: digits }).format(ratio * 100)} %`;

/** Commission in cents for a given GMV and rate (bps), rounded down like TikTok settlements. */
export const commissionFor = (gmvCents: number, bps: number) => Math.floor((gmvCents * bps) / 10_000);
