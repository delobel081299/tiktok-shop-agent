import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { PageHeader } from "@/components/page-header";
import { requireOrg, requireUser } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db/client";
import { account } from "@/server/db/schema";
import { getSettings } from "@/server/services/settings";
import { SettingsView } from "./settings-view";

export const metadata: Metadata = { title: "Paramètres" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  const session = await requireUser();
  const ctx = await requireOrg();
  const sp = await searchParams;
  const settings = await getSettings(ctx);
  const [cred] = await db.select({ id: account.id }).from(account).where(and(eq(account.userId, session.user.id), eq(account.providerId, "credential")));
  return (
    <>
      <PageHeader title="Paramètres" />
      <SettingsView
        tab={sp.onglet ?? "marque"}
        orgName={ctx.orgName}
        role={ctx.role}
        canEditBrand={can(ctx.role, "organization", "update")}
        canExport={can(ctx.role, "data", "export")}
        canDelete={can(ctx.role, "data", "delete")}
        hasPassword={Boolean(cred)}
        twoFactorEnabled={Boolean((session.user as { twoFactorEnabled?: boolean | null }).twoFactorEnabled)}
        settings={{
          brandDescription: settings.brandDescription ?? "",
          brandVoice: settings.brandVoice ?? "",
          defaultCommissionPercent: settings.defaultCommissionBps / 100,
          weeklyReportEnabled: settings.weeklyReportEnabled,
          plan: settings.plan,
          trialEndsAt: settings.trialEndsAt?.toISOString() ?? null,
        }}
      />
    </>
  );
}
