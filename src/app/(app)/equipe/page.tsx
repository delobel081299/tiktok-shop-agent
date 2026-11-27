import type { Metadata } from "next";
import { and, asc, eq } from "drizzle-orm";
import { PageHeader } from "@/components/page-header";
import { requireOrg } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db/client";
import { invitation, member, user } from "@/server/db/schema";
import { TeamView } from "./team-view";

export const metadata: Metadata = { title: "Équipe" };

export default async function TeamPage() {
  const ctx = await requireOrg();
  const [members, invitations] = await Promise.all([
    db
      .select({ id: member.id, role: member.role, createdAt: member.createdAt, userId: user.id, name: user.name, email: user.email, image: user.image })
      .from(member)
      .innerJoin(user, eq(user.id, member.userId))
      .where(eq(member.organizationId, ctx.orgId))
      .orderBy(asc(member.createdAt)),
    db
      .select({ id: invitation.id, email: invitation.email, role: invitation.role, expiresAt: invitation.expiresAt })
      .from(invitation)
      .where(and(eq(invitation.organizationId, ctx.orgId), eq(invitation.status, "pending")))
      .orderBy(asc(invitation.expiresAt)),
  ]);
  return (
    <>
      <PageHeader title="Équipe" description="Invitez vos collègues ou votre agence. Les propriétaires gèrent tout, les administrateurs gèrent l’équipe et la boutique, les membres travaillent sur les campagnes." />
      <TeamView
        me={ctx.userId}
        myRole={ctx.role}
        canInvite={can(ctx.role, "invitation", "create")}
        members={members.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() }))}
        invitations={invitations.map((i) => ({ ...i, role: i.role ?? "member", expiresAt: i.expiresAt.toISOString() }))}
      />
    </>
  );
}
