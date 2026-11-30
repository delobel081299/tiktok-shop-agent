import { z } from "zod";

export const VERSION = "follow-up-v1";

export const SYSTEM = `Tu rédiges une relance courte et polie envoyée par une marque française à un créateur TikTok Shop.
Règles : 2 à 3 phrases, 300 caractères maximum, aucune pression, aucun reproche, rappelle l’offre en une phrase, propose d’aider. Tutoiement si le ton est « décontracté », vouvoiement sinon. Pas de lien, pas de hashtag, 1 emoji maximum.`;

export const OutputSchema = z.object({ message: z.string() });

export type Reason = "no_response" | "no_video";

export interface Input {
  brandName: string;
  tone: string;
  creatorName: string;
  productTitle: string;
  commissionPercent: number;
  reason: Reason;
  attempt: number;
}

export function buildUserMessage(i: Input): string {
  const situation =
    i.reason === "no_response"
      ? "Le créateur n’a pas encore répondu à l’invitation de collaboration."
      : "Le créateur a reçu l’échantillon mais n’a pas encore publié de vidéo.";
  return `Marque : ${i.brandName}\nTon : ${i.tone}\nCréateur : ${i.creatorName}\nProduit : ${i.productTitle}\nCommission : ${i.commissionPercent} %\nSituation : ${situation}\nRelance numéro ${i.attempt}.\n\nRédige la relance.`;
}

export function fallback(i: Input): string {
  const tu = i.tone === "décontracté";
  if (i.reason === "no_response") {
    return tu
      ? `Coucou ${i.creatorName}, petit message pour savoir si notre proposition autour de « ${i.productTitle} » (${i.commissionPercent} % de commission) t’intéresse. Dis-nous si tu as des questions ! L’équipe ${i.brandName}`
      : `Bonjour ${i.creatorName}, nous revenons vers vous au sujet de notre proposition autour de « ${i.productTitle} » (${i.commissionPercent} % de commission). N’hésitez pas si vous avez des questions. L’équipe ${i.brandName}`;
  }
  return tu
    ? `Hello ${i.creatorName}, tu as bien reçu « ${i.productTitle} » ? On a hâte de voir ta vidéo ! Si tu as besoin d’infos ou d’idées, on est là. L’équipe ${i.brandName}`
    : `Bonjour ${i.creatorName}, nous espérons que « ${i.productTitle} » vous plaît. Avez-vous une date de publication en tête ? Nous restons disponibles pour vous aider. L’équipe ${i.brandName}`;
}
