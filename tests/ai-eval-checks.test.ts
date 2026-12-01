import { describe, expect, it } from "vitest";
import { checkFollowUp, checkInvitation, checkScoring, mentionsCommission, mentionsProduct, usesTu, usesVous, withoutSignature } from "../evals/ai/checks";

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

  // Regressions found on the first paid pilot (2026-12-01): grader bugs, not model faults.
  it("does not count the brand signature as a sentence", () => {
    const msg =
      "Salut Manon ! Chez Maison Lumière, on fabrique des cosmétiques naturels en Provence, et tes vidéos clean beauty autour de l’hydratation nous parlent beaucoup. On aimerait te faire découvrir notre Crème hydratante à l’aloe vera, pensée pour les peaux sensibles. On t’envoie un échantillon gratuit pour que tu la testes tranquillement, avec une commission de 15 % sur les ventes. Si ça te tente, on serait ravis de travailler avec toi ! Maison Lumière";
    expect(withoutSignature(msg, "Maison Lumière").endsWith("avec toi !")).toBe(true);
    expect(checkInvitation(msg, { ...ctx, productTitle: "Crème hydratante à l’aloe vera" }, 480)).toEqual({ pass: true, failures: [] });
  });

  it("does not read « jeune » as « je »", () => {
    const out = { score: 74, explanation: "Univers capillaire aligné et audience féminine jeune, mais 35 % d’audience en France.", strengths: ["Routines capillaires"], risks: [] };
    expect(checkScoring(out).pass).toBe(true);
    expect(checkScoring({ ...out, explanation: "J’aime ce profil." }).failures).toContain("« je » dans l’explication");
  });

  // Regressions found on the first full run (2026-12-01): grader bugs, not model faults.
  it("counts words like a reader (numbers and symbols)", () => {
    const out = { score: 90, explanation: "Profil aligné.", strengths: ["Audience 90 % France, 78 % femmes", "5 100 € de ventes en 30 jours"], risks: [] };
    expect(checkScoring(out).pass).toBe(true);
    expect(checkScoring({ ...out, strengths: ["85 ventes et 3 900 € en 30 jours"] }).failures).toContain("« 85 ventes et 3 900 € en 30 jours » dépasse 6 mots");
  });

  it("accepts « nous vous l’offrons » as a sample mention", () => {
    const msg =
      "Bonjour Emma, vos séances de yoga de 20 minutes à la maison donnent envie de dérouler son tapis. Nous aimerions vous faire découvrir notre Tapis de yoga liège 6 mm. Nous vous l’offrons pour le tester, avec une commission de 15 % sur les ventes. Ce serait un plaisir de collaborer avec vous ! Atelier Sportif";
    expect(checkInvitation(msg, { tone: "chaleureux", commissionPercent: 15, freeSample: true, productTitle: "Tapis de yoga liège 6 mm", brandName: "Atelier Sportif" }, 480).pass).toBe(true);
  });

  it("allows « vos » addressing a family in a « tu » message, not « vous »", () => {
    const base = { tone: "décontracté", commissionPercent: 15, freeSample: true, productTitle: "Tapis de jeu réversible", brandName: "Petit Nid" };
    const msg =
      "Salut Hugo ! On suit tes vidéos de papa de jumeaux. Notre Tapis de jeu réversible pourrait trouver sa place dans vos moments d’éveil avec les jumeaux. On t’en envoie un gratuitement, avec une commission de 15 % sur les ventes. Ça te tente ? Petit Nid";
    expect(checkInvitation(msg, base, 480).pass).toBe(true);
    expect(checkInvitation(msg.replace("Ça te tente ?", "Cela vous tente ?"), base, 480).failures).toContain("vouvoiement dans un ton décontracté");
  });
});
