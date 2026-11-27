import type { Metadata } from "next";
import { Plus } from "@phosphor-icons/react/ssr";
import { ButtonLink } from "@/components/button-link";
import { PageHeader } from "@/components/page-header";
import { requireOrg } from "@/server/auth/context";
import { listCampaigns } from "@/server/services/campaigns";
import { CampaignsTable } from "./campaigns-table";

export const metadata: Metadata = { title: "Campagnes" };

export default async function CampaignsPage() {
  const ctx = await requireOrg();
  const campaigns = await listCampaigns(ctx);
  return (
    <>
      <PageHeader
        title="Campagnes"
        description="Une campagne invite une sélection de créateurs en collaboration ciblée, avec une commission et un message personnalisé pour chacun."
        actions={
          <ButtonLink href="/campagnes/nouvelle" leftSection={<Plus size={16} />}>
            Nouvelle campagne
          </ButtonLink>
        }
      />
      <CampaignsTable
        campaigns={campaigns.map((c) => ({
          id: c.id,
          name: c.name,
          status: c.status,
          commissionBps: c.commissionBps,
          creators: c.creators,
          invited: c.invited,
          accepted: c.accepted,
          gmvCents: c.gmvCents,
          products: c.productTitles,
          createdAt: c.createdAt.toISOString(),
          sentAt: c.sentAt?.toISOString() ?? null,
        }))}
      />
    </>
  );
}
