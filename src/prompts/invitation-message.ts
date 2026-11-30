import { z } from "zod";

export const VERSION = "invitation-v1";

export const MAX_LENGTH = 480;

export const SYSTEM = `Tu rédiges des messages d’invitation à une collaboration ciblée TikTok Shop, envoyés par une marque française à un créateur.

Objectif : donner envie au créateur d’accepter, en montrant que la marque connaît son contenu.

Règles :
- Français naturel, ton indiqué par la marque, tutoiement si le ton est « décontracté », vouvoiement sinon.
- 3 à 5 phrases, ${MAX_LENGTH} caractères maximum, pas d’objet, pas de signature longue (juste le nom de la marque).
- Mentionne un élément concret du contenu du créateur (catégorie, type de vidéos, mots-clés) et le produit par son nom.
- Mentionne la commission proposée et l’échantillon gratuit si offert.
- Interdits : promesses de gains, superlatifs creux (« incroyable », « révolutionnaire »), emojis en excès (2 maximum), hashtags, liens, données personnelles.
- Ne jamais inventer de chiffres absents des données fournies.`;

export const OutputSchema = z.object({
  message: z.string().describe(`Le message d’invitation, ${MAX_LENGTH} caractères maximum`),
});

export interface Input {
  brand: { name: string; voice: string | null; description: string | null };
  campaign: { name: string; brief: string | null; tone: string; commissionPercent: number; freeSample: boolean };
  products: { title: string; category: string }[];
  creator: { handle: string; displayName: string; bio: string | null; categories: string[]; keywords: string[] };
  scoreExplanation: string | null;
}

export function buildUserMessage(i: Input): string {
  return `<marque>
Nom : ${i.brand.name}
Description : ${i.brand.description ?? "—"}
Voix de marque : ${i.brand.voice ?? "—"}
</marque>

<campagne>
Nom : ${i.campaign.name}
Brief : ${i.campaign.brief ?? "—"}
Ton : ${i.campaign.tone}
Commission : ${i.campaign.commissionPercent} %
Échantillon gratuit : ${i.campaign.freeSample ? "oui" : "non"}
Produits : ${i.products.map((p) => `${p.title} (${p.category})`).join(" ; ")}
</campagne>

<createur>
Pseudo : @${i.creator.handle}
Nom affiché : ${i.creator.displayName}
Bio : ${i.creator.bio ?? "—"}
Catégories : ${i.creator.categories.join(", ")}
Mots-clés : ${i.creator.keywords.join(", ")}
Pourquoi ce créateur : ${i.scoreExplanation ?? "—"}
</createur>

Rédige le message d’invitation.`;
}

/** Template used without an AI key (and as a safety net if the AI call fails). */
export function fallback(i: Input): string {
  const tu = i.campaign.tone === "décontracté";
  const first = i.creator.displayName.split(/[ |]/)[0] || i.creator.handle;
  const product = i.products[0]?.title ?? "nos produits";
  const theme = i.creator.keywords.slice(0, 2).join(" et ") || i.creator.categories[0]?.toLowerCase() || "ton contenu";
  const sample = i.campaign.freeSample ? (tu ? " On t’envoie l’échantillon gratuitement." : " Nous vous offrons l’échantillon.") : "";
  return tu
    ? `Hello ${first} ! On adore tes vidéos autour de ${theme}. Chez ${i.brand.name}, on pense que « ${product} » plairait beaucoup à ta communauté. On te propose une collaboration avec ${i.campaign.commissionPercent} % de commission sur chaque vente.${sample} Partant(e) ? L’équipe ${i.brand.name}`
    : `Bonjour ${first}, nous suivons vos contenus autour de ${theme} avec beaucoup d’intérêt. Chez ${i.brand.name}, nous pensons que « ${product} » correspond parfaitement à votre communauté. Nous vous proposons une collaboration rémunérée à ${i.campaign.commissionPercent} % de commission par vente.${sample} Au plaisir d’échanger ! L’équipe ${i.brand.name}`;
}
