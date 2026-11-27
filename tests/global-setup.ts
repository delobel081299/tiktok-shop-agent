import "dotenv/config";
import postgres from "postgres";
import { runMigrations } from "../scripts/migrate";

/** Resets the dedicated test database and applies migrations once per test run. */
export default async function setup() {
  const url = process.env.DATABASE_URL_TEST ?? "postgres://shopagent:shopagent@localhost:5432/shopagent_test";
  process.env.DATABASE_URL = url;
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  await sql.unsafe("DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE; CREATE SCHEMA public;");
  await sql.end();
  await runMigrations(url);
}
