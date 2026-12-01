import { expect, test } from "@playwright/test";

const DOCS = [
  { path: "/conditions", title: "Conditions générales d’utilisation" },
  { path: "/confidentialite", title: "Politique de confidentialité" },
  { path: "/sous-traitance", title: "Accord de sous-traitance des données" },
  { path: "/mentions-legales", title: "Mentions légales" },
];

test("les pages légales sont publiques et reliées entre elles", async ({ page }) => {
  for (const d of DOCS) {
    await page.goto(d.path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(d.title);
    await expect(page.getByRole("navigation", { name: "Documents légaux" }).locator("[aria-current=page]")).toHaveAttribute("href", d.path);
  }
});

test("l’inscription renvoie vers les conditions et la confidentialité", async ({ page }) => {
  await page.goto("/inscription");
  await expect(page.getByRole("link", { name: "conditions d’utilisation" })).toHaveAttribute("href", "/conditions");
  await expect(page.getByRole("link", { name: "politique de confidentialité" })).toHaveAttribute("href", "/confidentialite");
  await expect(page.getByRole("navigation", { name: "Informations légales" }).getByRole("link", { name: "Mentions légales" })).toBeVisible();
});
