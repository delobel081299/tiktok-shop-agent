import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema>;

const g = globalThis as unknown as { __db?: Database; __sql?: postgres.Sql };

function connectionUrl() {
  return process.env.DATABASE_URL ?? "postgres://shopagent:shopagent@localhost:5432/shopagent";
}

/** Shared Drizzle instance (re-used across hot reloads in dev). */
export function getDb(): Database {
  if (!g.__db) {
    g.__sql = postgres(connectionUrl(), { max: Number(process.env.DB_POOL_SIZE ?? 10), onnotice: () => {} });
    g.__db = drizzle(g.__sql, { schema, casing: "snake_case" });
  }
  return g.__db;
}

export async function closeDb() {
  await g.__sql?.end({ timeout: 5 });
  g.__db = undefined;
  g.__sql = undefined;
}

export const db = new Proxy({} as Database, {
  get(_t, prop) {
    const target = getDb() as unknown as Record<string | symbol, unknown>;
    const value = target[prop];
    return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(target) : value;
  },
});
