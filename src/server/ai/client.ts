import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { env } from "@/server/env";
import { logger } from "@/server/logger";

let client: Anthropic | undefined;

export const isAiEnabled = () => Boolean(env().ANTHROPIC_API_KEY);
export const aiModel = () => env().ANTHROPIC_MODEL;

export function anthropic(): Anthropic {
  if (!isAiEnabled()) throw new Error("ANTHROPIC_API_KEY is not configured");
  client ??= new Anthropic({ apiKey: env().ANTHROPIC_API_KEY, maxRetries: 3 });
  return client;
}

export class AiRefusalError extends Error {
  constructor(public readonly category: string | null) {
    super(`Model refused the request (${category ?? "unknown"})`);
  }
}

export type AiUseCase = "scoring" | "invitation" | "follow-up" | "weekly";

/** What one structured call cost and returned, for evals and cost accounting. Never contains secrets. */
export interface AiCallRecord {
  useCase: AiUseCase;
  /** Model that actually served the call (a server-side fallback may differ from aiModel()). */
  model: string;
  usage: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null };
  stopReason: string | null;
  latencyMs: number;
  system: string;
  user: string;
  output: unknown;
}

const callListeners = new Set<(r: AiCallRecord) => void>();

/** Observe every structured AI call. Returns the unsubscribe function. */
export function onAiCall(listener: (r: AiCallRecord) => void): () => void {
  callListeners.add(listener);
  return () => callListeners.delete(listener);
}

/**
 * One structured call: JSON output validated by Zod. The system prompt is cached (it is stable per
 * use-case), and server-side refusal fallbacks are enabled.
 */
export async function structuredCall<S extends z.ZodType>(args: {
  useCase: AiUseCase;
  system: string;
  user: string;
  schema: S;
  maxTokens?: number;
}): Promise<z.infer<S>> {
  const started = Date.now();
  const res = await anthropic().beta.messages.parse({
    model: aiModel(),
    max_tokens: args.maxTokens ?? 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: [{ type: "text", text: args.system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: args.user }],
    output_config: { effort: env().ANTHROPIC_EFFORT, format: betaZodOutputFormat(args.schema) },
  });
  const record: AiCallRecord = {
    useCase: args.useCase,
    model: res.model,
    usage: res.usage,
    stopReason: res.stop_reason,
    latencyMs: Date.now() - started,
    system: args.system,
    user: args.user,
    output: res.parsed_output ?? null,
  };
  for (const listener of callListeners) listener(record);
  if (res.stop_reason === "refusal") throw new AiRefusalError(res.stop_details?.category ?? null);
  if (res.parsed_output == null) throw new Error(`Unparseable AI output (stop_reason=${res.stop_reason})`);
  return res.parsed_output as z.infer<S>;
}

/** JSON schema of a Zod schema, for Message Batches requests (which cannot use .parse()). */
export function jsonFormat<S extends z.ZodType>(schema: S) {
  const f = betaZodOutputFormat(schema);
  return { type: "json_schema" as const, schema: f.schema };
}

/** Run async work with bounded concurrency. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]!, i);
    }
  });
  await Promise.all(workers);
  return out;
}

export function logAiFallback(useCase: string, err: unknown) {
  logger.warn(`[ai] ${useCase} failed, using heuristic fallback: ${err instanceof Error ? err.message : String(err)}`);
}
