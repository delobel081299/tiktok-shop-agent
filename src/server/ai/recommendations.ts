import { recommendationsPrompt } from "@/prompts";
import { isAiEnabled, logAiFallback, structuredCall } from "./client";

export interface WeeklyNarrative {
  summary: string;
  rationales: Map<string, string>;
  source: "ai" | "heuristic";
}

/** AI writes the weekly summary and polishes rationales; actions themselves come from the rules engine. */
export async function writeWeeklyNarrative(input: recommendationsPrompt.Input): Promise<WeeklyNarrative> {
  const fallback: WeeklyNarrative = { summary: recommendationsPrompt.fallbackSummary(input), rationales: new Map(), source: "heuristic" };
  if (!isAiEnabled()) return fallback;
  try {
    const out = await structuredCall({
      useCase: "weekly",
      system: recommendationsPrompt.SYSTEM,
      user: recommendationsPrompt.buildUserMessage(input),
      schema: recommendationsPrompt.OutputSchema,
      maxTokens: 6000,
    });
    const known = new Set(input.recommendations.map((r) => r.id));
    return {
      summary: out.summary.trim(),
      rationales: new Map(out.rationales.filter((r) => known.has(r.id)).map((r) => [r.id, r.rationale.trim().slice(0, 240)])),
      source: "ai",
    };
  } catch (err) {
    logAiFallback("weekly", err);
    return fallback;
  }
}
