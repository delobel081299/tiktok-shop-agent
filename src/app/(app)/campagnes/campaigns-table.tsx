"use client";

import { Badge, Button, Card, Center, Stack, Text, ThemeIcon } from "@mantine/core";
import { PaperPlaneTilt } from "@phosphor-icons/react";
import { DataTable } from "mantine-datatable";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatBps, formatDate, formatEuros, formatPercent } from "@/components/format";
import { CAMPAIGN_STATUS } from "@/components/status";

interface Row {
  id: string;
  name: string;
  status: string;
  commissionBps: number;
  creators: number;
  invited: number;
  accepted: number;
  gmvCents: number;
  products: string[];
  createdAt: string;
  sentAt: string | null;
}

export function CampaignsTable({ campaigns }: { campaigns: Row[] }) {
  const router = useRouter();
  if (campaigns.length === 0) {
    return (
      <Card padding="xl">
        <Center>
          <Stack align="center" gap="sm" maw={420} ta="center" py="xl">
            <ThemeIcon size={56} radius="xl" variant="light">
              <PaperPlaneTilt size={28} />
            </ThemeIcon>
            <Text fw={600}>Aucune campagne pour l’instant</Text>
            <Text size="sm" c="dimmed">
              Sélectionnez des créateurs dans l’onglet Créateurs, ou créez directement une campagne : l’IA rédige un message pour chacun, vous validez avant l’envoi.
            </Text>
            <Button component={Link} href="/campagnes/nouvelle" mt="sm">
              Créer ma première campagne
            </Button>
          </Stack>
        </Center>
      </Card>
    );
  }
  return (
    <Card padding={0}>
      <DataTable
        highlightOnHover
        verticalSpacing="md"
        records={campaigns}
        onRowClick={({ record }) => router.push(`/campagnes/${record.id}`)}
        columns={[
          {
            accessor: "name",
            title: "Campagne",
            render: (c) => (
              <div>
                <Text size="sm" fw={600}>
                  {c.name}
                </Text>
                <Text size="xs" c="dimmed" truncate maw={320}>
                  {c.products.join(", ")}
                </Text>
              </div>
            ),
          },
          {
            accessor: "status",
            title: "Statut",
            render: (c) => <Badge color={CAMPAIGN_STATUS[c.status]?.color}>{CAMPAIGN_STATUS[c.status]?.label ?? c.status}</Badge>,
          },
          { accessor: "commissionBps", title: "Commission", textAlign: "right", render: (c) => formatBps(c.commissionBps) },
          { accessor: "creators", title: "Créateurs", textAlign: "right" },
          {
            accessor: "accepted",
            title: "Acceptation",
            textAlign: "right",
            render: (c) => (c.invited ? `${c.accepted}/${c.invited} · ${formatPercent(c.accepted / c.invited, 0)}` : "—"),
          },
          { accessor: "gmvCents", title: "Ventes", textAlign: "right", render: (c) => (c.gmvCents ? formatEuros(c.gmvCents) : "—") },
          { accessor: "createdAt", title: "Créée le", textAlign: "right", render: (c) => formatDate(c.createdAt) },
        ]}
      />
    </Card>
  );
}
