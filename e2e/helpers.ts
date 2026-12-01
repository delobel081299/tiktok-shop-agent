import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { SERVER_LOG } from "./env";

export const DEMO = { email: "demo@shopagent.fr", password: "ShopAgent-demo-2026" };

/** Last link of the given kind sent to `email`, read from the server log (no Resend in e2e). */
export async function linkFromEmail(email: string, path: string): Promise<string> {
  let link: string | undefined;
  await expect
    .poll(
      () => {
        const log = readFileSync(SERVER_LOG, "utf8");
        const block = log.slice(log.lastIndexOf(`→ ${email}`));
        link = block.match(new RegExp(`https?://\\S*${path.replace(/[/?]/g, "\\$&")}\\S+`))?.[0];
        return link;
      },
      { message: `e-mail with a ${path} link for ${email}`, timeout: 15_000 },
    )
    .toBeTruthy();
  return link!;
}

export async function signIn(page: Page, email: string, password: string) {
  await page.goto("/connexion");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/connexion"));
}

/** No error boundary, no Next.js error overlay. */
export async function expectNoAppError(page: Page) {
  await expect(page.getByText(/Cette page n’a pas pu se charger|Application error|Something went wrong/i)).toHaveCount(0);
}
