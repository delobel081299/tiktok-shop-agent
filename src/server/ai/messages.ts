import { followUpPrompt, invitationPrompt } from "@/prompts";
import { isAiEnabled, logAiFallback, mapLimit, structuredCall } from "./client";

export interface GeneratedMessage {
  text: string;
  source: "ai" | "heuristic";
}

const clip = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`);

export async function generateInvitationMessages(inputs: invitationPrompt.Input[]): Promise<GeneratedMessage[]> {
  if (!isAiEnabled()) return inputs.map((i) => ({ text: invitationPrompt.fallback(i), source: "heuristic" }));
  return mapLimit(inputs, 4, async (i) => {
    try {
      const out = await structuredCall({
        useCase: "invitation",
        system: invitationPrompt.SYSTEM,
        user: invitationPrompt.buildUserMessage(i),
        schema: invitationPrompt.OutputSchema,
        maxTokens: 2000,
      });
      return { text: clip(out.message.trim(), invitationPrompt.MAX_LENGTH), source: "ai" as const };
    } catch (err) {
      logAiFallback("invitation", err);
      return { text: invitationPrompt.fallback(i), source: "heuristic" as const };
    }
  });
}

export async function generateFollowUpMessage(i: followUpPrompt.Input): Promise<GeneratedMessage> {
  if (!isAiEnabled()) return { text: followUpPrompt.fallback(i), source: "heuristic" };
  try {
    const out = await structuredCall({ useCase: "follow-up", system: followUpPrompt.SYSTEM, user: followUpPrompt.buildUserMessage(i), schema: followUpPrompt.OutputSchema, maxTokens: 1500 });
    return { text: clip(out.message.trim(), 320), source: "ai" };
  } catch (err) {
    logAiFallback("follow-up", err);
    return { text: followUpPrompt.fallback(i), source: "heuristic" };
  }
}
