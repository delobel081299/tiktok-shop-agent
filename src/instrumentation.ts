import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (!process.env.SENTRY_DSN) return;
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV,
    tracesSampleRate: 0.1, // GDPR: Sentry v11 sends no PII (IP, cookies, user) unless explicitly enabled
  });
}

export const onRequestError = Sentry.captureRequestError;
