"use client";

import { Badge, Button, type MantineTheme, Paper, Stack, Text, Title } from "@mantine/core";
import { DataTable } from "mantine-datatable";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatBps, formatDate, formatEuros, formatPercent } from "@/components/format";
import { CAMPAIGN_STATUS } from "@/components/status";

// Phones keep the columns that answer "where is this campaign": name, status, sales.
const fromSm = (theme: MantineTheme) => `(min-width: ${theme.breakpoints.sm})`;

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
      <Paper withBorder p="xl">
        <Stack align="flex-start" gap="sm" maw={560}>
          <Title order={2} size="h3">
            Aucune campagne pour l’instant
          </Title>
          <Text size="sm" c="dimmed">
            Une campagne invite une sélection de créateurs avec une commission. L’IA écrit un message pour chacun, et rien ne part avant votre validation.
          </Text>
          <Button component={Link} href="/campagnes/nouvelle" mt="xs">
            Créer une campagne
          </Button>
        </Stack>
      </Paper>
    );
  }
  return (
    <Paper withBorder>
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
            noWrap: true,
            render: (c) => <Badge color={CAMPAIGN_STATUS[c.status]?.color}>{CAMPAIGN_STATUS[c.status]?.label ?? c.status}</Badge>,
          },
          { accessor: "commissionBps", title: "Commission", textAlign: "right", visibleMediaQuery: fromSm, render: (c) => formatBps(c.commissionBps) },
          { accessor: "creators", title: "Créateurs", textAlign: "right", visibleMediaQuery: fromSm },
          {
            accessor: "accepted",
            title: "Acceptation",
            textAlign: "right",
            visibleMediaQuery: fromSm,
            render: (c) => (c.invited ? `${formatPercent(c.accepted / c.invited, 0)} (${c.accepted} sur ${c.invited})` : "–"),
          },
          { accessor: "gmvCents", title: "Ventes", textAlign: "right", noWrap: true, render: (c) => (c.gmvCents ? formatEuros(c.gmvCents) : "–") },
          { accessor: "createdAt", title: "Créée le", textAlign: "right", visibleMediaQuery: fromSm, render: (c) => formatDate(c.createdAt) },
        ]}
      />
    </Paper>
  );
}
