import { expect, test } from "@playwright/test";
import { DEMO, expectNoAppError, signIn } from "./helpers";

test("les pages de l’app exigent une connexion", async ({ page }) => {
  await page.goto("/tableau-de-bord");
  await expect(page).toHaveURL(/\/connexion/);
});

test("marque de démo : chaque écran se charge avec ses données", async ({ page }) => {
  await signIn(page, DEMO.email, DEMO.password);

  const screens: { path: string; heading: RegExp; content: RegExp }[] = [
    { path: "/tableau-de-bord", heading: /tableau de bord|bonjour/i, content: /Maison Lumière/ },
    { path: "/createurs", heading: /^Créateurs$/, content: /sur \d+/ },
    { path: "/campagnes", heading: /^Campagnes$/, content: /À valider[\s\S]*En cours/ },
    { path: "/pipeline", heading: /^Pipeline$/, content: /Invité|Accepté/ },
    { path: "/recommandations", heading: /^Recommandations$/, content: /\S/ },
    { path: "/boutique", heading: /^Boutique TikTok Shop$/, content: /produits actifs/ },
    { path: "/equipe", heading: /^Équipe$/, content: /julien@agence-demo\.fr/ },
    { path: "/parametres", heading: /^Paramètres$/, content: /\S/ },
  ];

  for (const s of screens) {
    await test.step(s.path, async () => {
      await page.goto(s.path);
      await expect(page.getByRole("heading", { level: 1 }).first()).toHaveText(s.heading);
      await expect(page.locator("main")).toContainText(s.content);
      await expectNoAppError(page);
    });
  }
});
