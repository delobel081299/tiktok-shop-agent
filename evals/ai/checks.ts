/**
 * Programmatic checks for the AI eval. Each one restates a rule written in the prompts (src/prompts/*), so a
 * failure means "the model broke an explicit rule", not a matter of taste. Taste is the team review's job.
 */
import type { scoringPrompt } from "@/prompts";

export interface CheckResult {
  pass: boolean;
  /** French reasons for each failed sub-check (empty when pass). */
  failures: string[];
}

const result = (failures: string[]): CheckResult => ({ pass: failures.length === 0, failures });

/** Words as a reader counts them: « 3 000 » is one number, lone symbols (%, €, /, :) are not words. */
const words = (s: string) =>
  s
    .replace(/(\d)[\s\u202f\u00a0](?=\d{3}\b)/g, "$1")
    .trim()
    .split(/\s+/)
    .filter((w) => /[\p{L}\d]/u.test(w)).length;
// Pictographic emojis (not punctuation or accented letters).
const emojiCount = (s: string) => (s.match(/\p{Extended_Pictographic}/gu) ?? []).length;
const sentences = (s: string) => s.split(/(?<=[.!?…])\s+(?=[A-ZÀ-ÖØ-Ý«"])/u).filter((x) => x.trim()).length;

/** Informal address: "tu" and its forms, as whole words (t’ / t' counted too). */
export function usesTu(s: string): boolean {
  return /(^|[^\p{L}])(tu|te|toi|ton|ta|tes|tien|tienne)(?![\p{L}])/iu.test(s) || /(^|[^\p{L}])t[’']\p{L}/iu.test(s);
}
export function usesVous(s: string): boolean {
  return /(^|[^\p{L}])(vous|votre|vos)(?![\p{L}])/iu.test(s);
}
/** Formal address beyond « vos », which can address a family or a group even in a « tu » message. */
function usesSingularVous(s: string): boolean {
  return /(^|[^\p{L}])(vous|votre)(?![\p{L}])/iu.test(s);
}

function addressCheck(s: string, tone: string, failures: string[]) {
  const tu = usesTu(s);
  const vous = usesVous(s);
  if (tone === "décontracté") {
    if (!tu) failures.push("ton décontracté sans tutoiement");
    if (usesSingularVous(s)) failures.push("vouvoiement dans un ton décontracté");
  } else {
    if (!vous) failures.push(`ton ${tone} sans vouvoiement`);
    if (tu) failures.push(`tutoiement dans un ton ${tone}`);
  }
}

function forbiddenCheck(s: string, maxEmojis: number, failures: string[]) {
  if (/#[\p{L}\d_]+/u.test(s)) failures.push("hashtag");
  if (/https?:\/\/|www\.|\b[\w-]+\.(com|fr|net|io)\b/i.test(s)) failures.push("lien");
  const e = emojiCount(s);
  if (e > maxEmojis) failures.push(`${e} emojis (max ${maxEmojis})`);
}

export function checkScoring(out: scoringPrompt.Output): CheckResult {
  const f: string[] = [];
  const ex = out.explanation.trim();
  if (ex.length > 200) f.push(`explication de ${ex.length} caractères (max 200)`);
  if (sentences(ex) > 1) f.push(`explication en ${sentences(ex)} phrases (une attendue)`);
  if (/(^|[^\p{L}])(je(?![\p{L}])|j[’'](?=\p{L}))/iu.test(ex)) f.push("« je » dans l’explication");
  if (/pré-?score|heuristi/i.test([ex, ...out.strengths, ...out.risks].join(" "))) f.push("mentionne le pré-score");
  if (out.strengths.length < 1 || out.strengths.length > 3) f.push(`${out.strengths.length} points forts (1 à 3)`);
  if (out.risks.length > 2) f.push(`${out.risks.length} points d’attention (max 2)`);
  for (const p of [...out.strengths, ...out.risks]) if (words(p) > 6) f.push(`« ${p} » dépasse 6 mots`);
  return result(f);
}

export interface MessageContext {
  tone: string;
  commissionPercent: number;
  freeSample: boolean;
  productTitle: string;
  brandName: string;
}

const HYPE = /incroyable|révolutionnaire|exceptionnel|extraordinaire|garanti|gagner gros|revenus? assurés?/i;

/** Commission written as "15 %", "15%", "15 pour cent". */
export function mentionsCommission(s: string, pct: number): boolean {
  const n = String(pct).replace(".", "[.,]");
  return new RegExp(`(^|[^\\d])${n}\\s?(%|pour ?cent)`, "i").test(s);
}

/** Product named by its title or its first two significant words. */
export function mentionsProduct(s: string, title: string): boolean {
  const norm = (x: string) => x.toLowerCase().replace(/[’']/g, "'");
  const t = norm(title);
  if (norm(s).includes(t)) return true;
  const key = t
    .split(/[\s,]+/)
    .filter((w) => w.length > 3 && !/^\d/.test(w))
    .slice(0, 2);
  return key.length > 0 && key.every((w) => norm(s).includes(w));
}

const escapeRe = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The prompts allow a short signature (the brand name): it is not a sentence. */
export function withoutSignature(s: string, brand: string): string {
  return s.replace(new RegExp(`[\\s—–-]*(?:l[’']équipe\\s+)?${escapeRe(brand)}\\s*[.!]?\\s*$`, "iu"), "").trim();
}

export function checkInvitation(raw: string, ctx: MessageContext, maxLength: number): CheckResult {
  const f: string[] = [];
  const s = raw.trim();
  if (s.length > maxLength) f.push(`${s.length} caractères (max ${maxLength})`);
  const n = sentences(withoutSignature(s, ctx.brandName));
  if (n < 3 || n > 5) f.push(`${n} phrases (3 à 5)`);
  addressCheck(s, ctx.tone, f);
  if (!mentionsCommission(s, ctx.commissionPercent)) f.push(`commission de ${ctx.commissionPercent} % absente`);
  if (!mentionsProduct(s, ctx.productTitle)) f.push("produit non nommé");
  if (ctx.freeSample && !/échantillon|offr|offert|gratuit/i.test(s)) f.push("échantillon gratuit non mentionné");
  if (!ctx.freeSample && /échantillon (gratuit|offert)|offert gratuitement|on t[’']envoie|nous vous envoyons/i.test(s)) f.push("promet un échantillon non prévu");
  if (HYPE.test(s)) f.push("superlatif creux ou promesse de gains");
  forbiddenCheck(s, 2, f);
  return result(f);
}

export function checkFollowUp(raw: string, ctx: MessageContext): CheckResult {
  const f: string[] = [];
  const s = raw.trim();
  if (s.length > 300) f.push(`${s.length} caractères (max 300)`);
  const n = sentences(withoutSignature(s, ctx.brandName));
  if (n < 2 || n > 3) f.push(`${n} phrases (2 à 3)`);
  addressCheck(s, ctx.tone, f);
  if (HYPE.test(s)) f.push("superlatif creux ou promesse de gains");
  if (/dernière chance|vite|urgent|toujours pas|pourquoi (tu n|vous n)/i.test(s)) f.push("pression ou reproche");
  forbiddenCheck(s, 1, f);
  return result(f);
}

