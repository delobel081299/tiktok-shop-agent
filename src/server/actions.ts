import "server-only";
import * as Sentry from "@sentry/nextjs";
import { ZodError } from "zod";
import { requireOrg } from "@/server/auth/context";
import { logger } from "@/server/logger";
import { ForbiddenError, NotFoundError, UserError, type OrgContext } from "@/server/services/scope";
import { InvalidTransitionError } from "@/server/domain/pipeline";
import { TikTokApiError } from "@/server/tiktok";
import { APIError } from "better-auth/api";
import { authErrorMessage } from "@/lib/auth-errors";

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

/** Wraps a server action: resolves the tenant context and turns errors into French messages. */
export function orgAction<I, O>(fn: (ctx: OrgContext, input: I) => Promise<O>) {
  return async (input: I): Promise<ActionResult<O>> => {
    const ctx = await requireOrg();
    try {
      return { ok: true, data: await fn(ctx, input) };
    } catch (err) {
      if (err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_")) throw err; // redirects
      return { ok: false, error: toMessage(err) };
    }
  };
}

export function toMessage(err: unknown): string {
  if (err instanceof UserError || err instanceof ForbiddenError || err instanceof NotFoundError) return err.message;
  if (err instanceof APIError) return authErrorMessage({ code: (err.body as { code?: string } | undefined)?.code, message: err.message, status: err.statusCode });
  if (err instanceof ZodError) return err.issues[0]?.message ?? "Données invalides.";
  if (err instanceof InvalidTransitionError) return "Ce changement d’étape n’est pas possible.";
  if (err instanceof TikTokApiError) {
    logger.error("TikTok API error", { code: err.code, status: err.status, msg: err.message });
    return "TikTok Shop n’a pas pu traiter la demande. Réessayez dans quelques instants.";
  }
  logger.error("Unexpected action error", { err: err instanceof Error ? (err.stack ?? err.message) : String(err) });
  Sentry.captureException(err);
  return "Une erreur inattendue est survenue. L’équipe a été prévenue.";
}
