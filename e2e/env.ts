export const E2E_PORT = 3100;
export const SERVER_LOG = "e2e/.artifacts/server.log";

const url = `http://localhost:${E2E_PORT}`;

/** Environment shared by the server under test and the global setup (seed). Fixed, test-only secrets. */
export const E2E_ENV: Record<string, string> = {
  APP_URL: url,
  BETTER_AUTH_URL: url,
  BETTER_AUTH_SECRET: "e2e-only-secret-e2e-only-secret-e2e-only",
  ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
  DATABASE_URL: process.env.DATABASE_URL_E2E ?? "postgres://shopagent:shopagent@localhost:5432/shopagent_e2e",
  PASSKEY_RP_ID: "localhost",
  TIKTOK_CLIENT: "mock",
  // Deterministic and free: heuristic scoring and messages, e-mails in the log, jobs run in-process.
  ANTHROPIC_API_KEY: "",
  RESEND_API_KEY: "",
  TRIGGER_SECRET_KEY: "",
  GOOGLE_CLIENT_ID: "",
  MICROSOFT_CLIENT_ID: "",
  APPLE_CLIENT_ID: "",
  SENTRY_DSN: "",
};
