/**
 * Measures one real weekly-report AI call on the local demo brand (run `pnpm db:seed` first, without an AI
 * key). Prints usage and cost only. `pnpm tsx evals/ai/measure-weekly.ts`
 */
import "dotenv/config";
import { eq } from "drizzle-orm";
import { onAiCall, type AiCallRecord } from "@/server/ai/client";
import { closeDb, db } from "@/server/db/client";
import { organization } from "@/server/db/schema";
import { generateWeeklyRecommendations } from "@/server/services/recommendations";
import { costUsd } from "./pricing";

async function main() {
  const [org] = await db.select({ id: organization.id }).from(organization).where(eq(organization.name, "Maison Lumière"));
  if (!org) throw new Error("Demo brand not found: run pnpm db:seed first");
  const calls: AiCallRecord[] = [];
  onAiCall((r) => calls.push(r));
  await generateWeeklyRecommendations({ orgId: org.id }, new Date(), { sendEmail: false });
  for (const c of calls)
    console.log(`${c.useCase} · ${c.model} · ${c.usage.input_tokens} entrée (+${c.usage.cache_read_input_tokens ?? 0} cache), ${c.usage.output_tokens} sortie · ${costUsd(c.model, c.usage).toFixed(4)} $ · ${(c.latencyMs / 1000).toFixed(1)} s`);
  if (!calls.length) console.log("Aucun appel IA (clé absente ou repli heuristique).");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
