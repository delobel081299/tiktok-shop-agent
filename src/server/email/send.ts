// Server-side module (also used by the standalone worker and Trigger.dev tasks, which run outside Next.js,
// so it cannot import "server-only"). Never import it from a Client Component.
import type { ReactElement } from "react";
import { render } from "@react-email/render";
import { Resend } from "resend";
import { env } from "@/server/env";
import { logger } from "@/server/logger";

export interface OutgoingEmail {
  to: string | string[];
  subject: string;
  react: ReactElement;
  /** Logical tag for analytics/debugging, e.g. "verify-email". */
  tag: string;
}

export interface DevEmail {
  id: string;
  to: string[];
  subject: string;
  html: string;
  text: string;
  tag: string;
  sentAt: string;
}

// Dev mailbox, kept in memory on the server process (only used without RESEND_API_KEY).
const g = globalThis as unknown as { __devMailbox?: DevEmail[] };
export function devMailbox(): DevEmail[] {
  g.__devMailbox ??= [];
  return g.__devMailbox;
}

let resend: Resend | undefined;

export async function sendEmail(email: OutgoingEmail): Promise<void> {
  const to = Array.isArray(email.to) ? email.to : [email.to];
  const html = await render(email.react);
  const text = await render(email.react, { plainText: true });
  const key = env().RESEND_API_KEY;

  if (!key) {
    const box = devMailbox();
    box.unshift({ id: crypto.randomUUID(), to, subject: email.subject, html, text, tag: email.tag, sentAt: new Date().toISOString() });
    box.splice(50);
    // Full text: verification and reset links must stay usable (staging has no Resend key).
    logger.info(`[email:dev] ${email.tag} → ${to.join(", ")} : ${email.subject}\n${text}`);
    return;
  }

  resend ??= new Resend(key);
  const { error } = await resend.emails.send({
    from: env().EMAIL_FROM,
    to,
    subject: email.subject,
    html,
    text,
    tags: [{ name: "category", value: email.tag }],
  });
  if (error) {
    logger.error(`[email] Resend error for ${email.tag}: ${error.message}`);
    throw new Error(`Email delivery failed: ${error.message}`);
  }
}
