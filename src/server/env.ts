import { z } from "zod";

const optional = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() !== "" ? v : undefined));

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  ENCRYPTION_KEY: optional,
  DATABASE_URL: z.string().default("postgres://shopagent:shopagent@localhost:5432/shopagent"),

  BETTER_AUTH_SECRET: optional,
  BETTER_AUTH_URL: optional,
  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
  MICROSOFT_CLIENT_ID: optional,
  MICROSOFT_CLIENT_SECRET: optional,
  MICROSOFT_TENANT_ID: z.string().default("common"),
  APPLE_CLIENT_ID: optional,
  APPLE_CLIENT_SECRET: optional,
  APPLE_APP_BUNDLE_IDENTIFIER: optional,
  PASSKEY_RP_ID: z.string().default("localhost"),
  PASSKEY_RP_NAME: z.string().default("ShopAgent"),

  TIKTOK_CLIENT: z.enum(["mock", "partner"]).default("mock"),
  TIKTOK_APP_KEY: optional,
  TIKTOK_APP_SECRET: optional,
  TIKTOK_SERVICE_ID: optional,
  TIKTOK_AUTH_BASE_URL: z.string().default("https://services.tiktokshop.com"),
  TIKTOK_TOKEN_BASE_URL: z.string().default("https://auth.tiktok-shops.com"),
  TIKTOK_API_BASE_URL: z.string().default("https://open-api.tiktokglobalshop.com"),
  TIKTOK_RATE_LIMIT_RPS: z.coerce.number().positive().default(5),
  TIKTOK_RATE_LIMIT_BURST: z.coerce.number().positive().default(10),
  MOCK_TIME_SCALE: z.coerce.number().positive().default(60),

  ANTHROPIC_API_KEY: optional,
  ANTHROPIC_MODEL: z.string().default("claude-opus-5-5"),
  ANTHROPIC_EFFORT: z.enum(["low", "medium", "high"]).default("medium"),
  AI_BATCH_THRESHOLD: z.coerce.number().int().positive().default(20),

  RESEND_API_KEY: optional,
  EMAIL_FROM: z.string().default("ShopAgent <bonjour@example.com>"),

  TRIGGER_SECRET_KEY: optional,

  SENTRY_DSN: optional,
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

/** Validated server environment. Read lazily so tests can override process.env. */
export function env(): Env {
  if (!cached) cached = schema.parse(process.env);
  return cached;
}

export function resetEnvCache() {
  cached = undefined;
}
