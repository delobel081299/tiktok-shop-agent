import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { member, organization } from "@/server/db/schema";
import type { OrgContext } from "@/server/services/scope";
import type { Role } from "./permissions";
import { auth } from "./auth";

export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

export async function requireUser() {
  const s = await getSession();
  if (!s) redirect("/connexion");
  return s;
}

export const listMyOrganizations = cache(async (userId: string) =>
  db
    .select({ id: organization.id, name: organization.name, slug: organization.slug, logo: organization.logo, role: member.role })
    .from(member)
    .innerJoin(organization, eq(organization.id, member.organizationId))
    .where(eq(member.userId, userId))
    .orderBy(asc(organization.name)),
);

/**
 * Tenant context for the current request. Membership is re-checked against the database on
 * every request — the session's activeOrganizationId alone is never trusted.
 */
export const getOrgContext = cache(async (): Promise<OrgContext | null> => {
  const s = await getSession();
  if (!s) return null;
  const orgs = await listMyOrganizations(s.user.id);
  const active = orgs.find((o) => o.id === s.session.activeOrganizationId) ?? orgs[0];
  if (!active) return null;
  return { orgId: active.id, orgName: active.name, userId: s.user.id, role: active.role as Role, user: { name: s.user.name, email: s.user.email } };
});

export async function requireOrg(): Promise<OrgContext> {
  const s = await requireUser();
  const ctx = await getOrgContext();
  if (!ctx) redirect("/bienvenue");
  if (ctx.orgId !== s.session.activeOrganizationId) {
    // Self-heal a stale active organization on the session.
    await auth.api.setActiveOrganization({ headers: await headers(), body: { organizationId: ctx.orgId } }).catch(() => undefined);
  }
  return ctx;
}

export async function isMember(userId: string, orgId: string) {
  const [m] = await db.select({ id: member.id }).from(member).where(and(eq(member.userId, userId), eq(member.organizationId, orgId)));
  return Boolean(m);
}
