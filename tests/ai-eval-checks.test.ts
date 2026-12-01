import { describe, expect, it } from "vitest";
import { checkFollowUp, checkInvitation, checkScoring, mentionsCommission, mentionsProduct, usesTu, usesVous } from "../evals/ai/checks";

const ctx = { tone: "décontracté", commissionPercent: 15, freeSample: true, productTitle: "Sérum apaisant à l’aloe vera", brandName: "Maison Lumière" };

describe("AI eval checks", () => {
  it("detects tu / vous as whole words", () => {
    expect(usesTu("On t’envoie un échantillon")).toBe(true);
    expect(usesTu("Ça te tente ?")).toBe(true);
    expect(usesTu("Ton contenu est top")).toBe(true);
    expect(usesTu("Une tutorielle, des tutos")).toBe(false);
    expect(usesVous("Votre contenu nous plaît")).toBe(true);
    expect(usesVous("vousoyer")).toBe(false);
  });

  it("finds the commission and the product", () => {
    expect(mentionsCommission("avec 15 % de commission", 15)).toBe(true);
    expect(mentionsCommission("avec 15% sur les ventes", 15)).toBe(true);
    expect(mentionsCommission("avec 115 % de commission", 15)).toBe(false);
    expect(mentionsProduct("notre sérum apaisant fait en Provence", "Sérum apaisant à l’aloe vera")).toBe(true);
    expect(mentionsProduct("notre crème", "Sérum apaisant à l’aloe vera")).toBe(false);
  });

  it("passes the real invitation from the smoke test", () => {
    const msg =
      "Salut Clara ! On suit tes routines simples pour peau sensible et on aime tes tests honnêtes. Chez Maison Lumière, on lance notre Sérum apaisant à l'aloe vera, une formule courte faite en Provence pour les peaux sensibles. On t'envoie un échantillon gratuit pour le tester à ta façon, avec 15 % de commission sur les ventes. Ça te tente ? 🌿 Maison Lumière";
    expect(checkInvitation(msg, ctx, 480)).toEqual({ pass: true, failures: [] });
  });

  it("flags broken invitation rules", () => {
    const r = checkInvitation("Bonjour, votre contenu est incroyable ! Découvrez www.lumiere.fr #skincare 🔥🔥🔥", ctx, 480);
    expect(r.pass).toBe(false);
    expect(r.failures).toEqual(
      expect.arrayContaining(["ton décontracté sans tutoiement", "vouvoiement dans un ton décontracté", "commission de 15 % absente", "produit non nommé", "superlatif creux ou promesse de gains", "hashtag", "lien", "3 emojis (max 2)"]),
    );
  });

  it("checks follow-ups and scoring outputs", () => {
    expect(checkFollowUp("Coucou Clara ! On revient vers toi pour notre sérum, avec 15 % de commission. Si tu as une question, on est là 🌿", ctx).pass).toBe(true);
    expect(checkFollowUp("Dernière chance Clara, toujours pas de réponse ? Réponds vite.", ctx).failures).toContain("pression ou reproche");
    const ok = { score: 80, explanation: "Créatrice peaux sensibles qui vend déjà, audience française.", strengths: ["Niche peau sensible"], risks: [] };
    expect(checkScoring(ok).pass).toBe(true);
    const bad = { score: 80, explanation: "Je pense que le pré-score est bon. Elle vend.", strengths: ["Un point fort beaucoup trop long pour la règle"], risks: ["a", "b", "c"] };
    expect(checkScoring(bad).failures.length).toBeGreaterThanOrEqual(4);
  });
});
