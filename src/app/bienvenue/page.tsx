import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { CenteredShell } from "@/components/centered-shell";
import { listMyOrganizations, requireUser } from "@/server/auth/context";
import { db } from "@/server/db/client";
import { invitation, organization } from "@/server/db/schema";
import { CreateBrandForm } from "./create-brand-form";

export const metadata: Metadata = { title: "Bienvenue" };

export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ nouvelle?: string }> }) {
  const session = await requireUser();
  const sp = await searchParams;
  const orgs = await listMyOrganizations(session.user.id);
  if (orgs.length > 0 && !sp.nouvelle) redirect("/tableau-de-bord");
  const pending = await db
    .select({ id: invitation.id, orgName: organization.name, role: invitation.role })
    .from(invitation)
    .innerJoin(organization, eq(organization.id, invitation.organizationId))
    .where(and(eq(invitation.email, session.user.email.toLowerCase()), eq(invitation.status, "pending")));
  return (
    <CenteredShell>
      <CreateBrandForm firstName={session.user.name.split(" ")[0] ?? ""} invitations={pending.map((p) => ({ ...p, role: p.role ?? "member" }))} isAdditional={orgs.length > 0} />
    </CenteredShell>
  );
}
