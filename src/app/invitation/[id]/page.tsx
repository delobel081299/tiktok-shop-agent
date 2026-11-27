import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { CenteredShell } from "@/components/centered-shell";
import { roleLabel } from "@/server/auth/auth";
import { getSession } from "@/server/auth/context";
import { db } from "@/server/db/client";
import { invitation, organization, user } from "@/server/db/schema";
import { AcceptInvitation } from "./accept-invitation";

export const metadata: Metadata = { title: "Invitation" };

export default async function InvitationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  if (!session) redirect(`/inscription?redirect=${encodeURIComponent(`/invitation/${id}`)}`);
  const [inv] = await db
    .select({ id: invitation.id, email: invitation.email, role: invitation.role, status: invitation.status, expiresAt: invitation.expiresAt, orgName: organization.name, inviter: user.name })
    .from(invitation)
    .innerJoin(organization, eq(organization.id, invitation.organizationId))
    .innerJoin(user, eq(user.id, invitation.inviterId))
    .where(eq(invitation.id, id));
  const valid = inv && inv.status === "pending" && inv.expiresAt > new Date();
  return (
    <CenteredShell>
      <AcceptInvitation
        id={id}
        valid={Boolean(valid)}
        orgName={inv?.orgName ?? ""}
        inviter={inv?.inviter ?? ""}
        role={inv ? roleLabel(inv.role ?? "member") : ""}
        wrongEmail={Boolean(inv && inv.email.toLowerCase() !== session.user.email.toLowerCase())}
        invitedEmail={inv?.email ?? ""}
      />
    </CenteredShell>
  );
}
