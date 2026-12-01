import { expect, test } from "@playwright/test";
import { expectNoAppError, linkFromEmail } from "./helpers";

/**
 * The beta's main journey, as a new brand: sign up, confirm the e-mail, create the brand, connect the
 * (mock) TikTok shop, find and score creators, build a campaign, review the messages and send it.
 */
test("nouvelle marque : de l’inscription à l’envoi d’une campagne", async ({ page }) => {
  const email = `e2e+${Date.now()}@example.com`;

  await test.step("inscription", async () => {
    await page.goto("/inscription");
    await page.getByLabel("Nom complet").fill("Inès Martin");
    await page.getByLabel("E-mail professionnel").fill(email);
    await page.getByLabel("Mot de passe", { exact: true }).fill("Un-mot-de-passe-solide-2026");
    await page.getByLabel(/J’accepte les conditions/).check();
    await page.getByRole("button", { name: "Créer mon compte" }).click();
    await expect(page.getByText("Vérifiez votre boîte mail")).toBeVisible();
  });

  await test.step("confirmation de l’e-mail et création de la marque", async () => {
    await page.goto(await linkFromEmail(email, "/api/auth/verify-email?"));
    await expect(page).toHaveURL(/\/bienvenue/);
    await page.getByLabel("Nom de la marque").fill("Atelier Inès");
    await page.getByRole("button", { name: "Créer la marque" }).click();
    await expect(page).toHaveURL(/\/boutique/);
  });

  await test.step("connexion de la boutique TikTok (simulée) et catalogue", async () => {
    await page.getByRole("button", { name: "Connecter TikTok Shop" }).click();
    await expect(page.getByRole("heading", { name: "Autoriser ShopAgent" })).toBeVisible();
    await page.getByRole("link", { name: "Autoriser" }).first().click();
    await expect(page).toHaveURL(/\/boutique\?connectee=1/);
    await expect(page.getByText("Boutique connectée")).toBeVisible();
    await expect(page.getByText(/\d+ produits actifs/)).toBeVisible();
  });

  await test.step("recherche et notation des créateurs", async () => {
    await page.getByRole("button", { name: "Découvrir des créateurs" }).first().click();
    await expect(page).toHaveURL(/\/createurs/);
    // With a connected shop and no creator yet, the search opens by itself, pre-filtered on the category.
    const dialog = page.getByRole("dialog", { name: "Rechercher des créateurs sur TikTok Shop" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Rechercher", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText(/\d+ créateurs trouvés/)).toBeVisible();
    await expect(page.getByRole("row").nth(3)).toBeVisible();
    await expectNoAppError(page);
  });

  await test.step("création de la campagne depuis la sélection", async () => {
    const rows = page.getByRole("row");
    for (const i of [1, 2, 3]) await rows.nth(i).getByRole("checkbox").check();
    await expect(page.getByText("3 créateurs sélectionnés")).toBeVisible();
    await page.getByRole("button", { name: "Créer une campagne" }).click();
    await expect(page).toHaveURL(/\/campagnes\/nouvelle/);
    await expect(page.getByText("3 créateurs sélectionnés")).toBeVisible();
    await page.getByLabel("Nom interne").fill("Lancement e2e");
    await page.getByRole("button", { name: /Générer les messages/ }).click();
    await expect(page).toHaveURL(/\/campagnes\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { name: "Lancement e2e" })).toBeVisible();
  });

  await test.step("relecture des messages et envoi", async () => {
    await expect(page.getByText("Relisez et validez les messages")).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: "Tout valider" }).click();
    await expect(page.getByText(/3 relus sur 3, dont 3 validés/)).toBeVisible();
    await page.getByRole("button", { name: "Envoyer 3 invitations" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Envoyer", exact: true }).click();
    await expect(page.getByText("3 invitations envoyées à TikTok Shop")).toBeVisible();
    await expect(page.getByRole("link", { name: "Voir le pipeline" })).toBeVisible();
    await expectNoAppError(page);
  });
});
