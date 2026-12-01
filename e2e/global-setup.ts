import { execSync } from "node:child_process";
import postgres from "postgres";
import { E2E_ENV } from "./env";

/**
 * Empties the e2e database (created if missing), applies migrations and loads the demo brand.
 * The web server may already be running: it only connects to the database on demand.
 */
export default async function globalSetup() {
  const url = new URL(E2E_ENV.DATABASE_URL!);
  const dbName = decodeURIComponent(url.pathname.slice(1));
  const admin = new URL(url);
  admin.pathname = "/postgres";

  const root = postgres(admin.toString(), { max: 1, onnotice: () => {} });
  const exists = await root`SELECT 1 FROM pg_database WHERE datname = ${dbName}`;
  if (exists.length === 0) await root.unsafe(`CREATE DATABASE "${dbName.replace(/"/g, '""')}"`);
  await root.end();

  const db = postgres(url.toString(), { max: 1, onnotice: () => {} });
  await db.unsafe("DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE; CREATE SCHEMA public;");
  await db.end();

  const env: NodeJS.ProcessEnv = { ...process.env, ...E2E_ENV, NODE_ENV: "development" };
  execSync("pnpm -s db:migrate", { env, stdio: "inherit" });
  execSync("pnpm -s db:seed", { env, stdio: "inherit" });
}
