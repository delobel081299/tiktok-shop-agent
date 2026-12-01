import { defineConfig, devices } from "@playwright/test";
import { E2E_ENV, E2E_PORT, SERVER_LOG } from "./e2e/env";

/**
 * End-to-end journeys against the production build (`pnpm build` first), the mock TikTok client and a
 * dedicated database (`shopagent_e2e`, wiped by the global setup). No AI key, no Resend: e-mails are read
 * from the server log.
 *   pnpm build && pnpm e2e
 */
export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${E2E_PORT}`,
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } } }],
  webServer: {
    // tee keeps the log readable by the tests (verification links) while still printing it.
    command: `mkdir -p e2e/.artifacts && pnpm start -p ${E2E_PORT} 2>&1 | tee ${SERVER_LOG}`,
    // Not /api/health: the database is (re)created by the global setup, which may run after the server starts.
    url: `http://localhost:${E2E_PORT}/connexion`,
    env: E2E_ENV,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
