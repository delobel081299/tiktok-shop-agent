"use client";

import { AreaChart, BarChart } from "@mantine/charts";
import { Avatar, Badge, Button, Card, Grid, Group, Progress, SegmentedControl, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { ArrowDownRight, ArrowRight, ArrowUpRight, CheckCircle, Circle } from "@phosphor-icons/react";
import { DataTable } from "mantine-datatable";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { formatEuros, formatEurosCompact, formatNumber, formatPercent } from "@/components/format";
import { STAGE_COLORS } from "@/components/status";
import { STAGE_LABELS, type Stage } from "@/server/domain/pipeline";
import type { Kpis } from "@/server/services/analytics";

interface Props {
  days: number;
  kpis: Kpis;
  series: { day: string; label: string; gmv: number; commission: number; orders: number }[];
  topCreators: { creatorId: string; handle: string; displayName: string; avatarUrl: string | null; gmvCents: number; orders: number; commissionCents: number }[];
  products: { productId: string; title: string; imageUrl: string | null; gmvCents: number; orders: number; units: number; commissionCents: number; creators: number }[];
  funnel: Record<string, number>;
  onboarding: { shop: boolean; creators: boolean; campaign: boolean; sent: boolean };
}

function Delta({ cur, prev }: { cur: number; prev: number }) {
  if (prev === 0) return cur > 0 ? <Badge color="mint" size="sm">Nouveau</Badge> : null;
  const d = (cur - prev) / prev;
  const up = d >= 0;
  return (
    <Badge size="sm" color={up ? "mint" : "coral"} leftSection={up ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}>
      {formatPercent(Math.abs(d), 0)}
    </Badge>
  );
}

function Stat({ label, value, extra }: { label: string; value: string; extra?: React.ReactNode }) {
  return (
    <Card padding="lg">
      <Text size="sm" c="dimmed" fw={500}>
        {label}
      </Text>
      <Group gap="xs" mt={6} align="baseline">
        <Text fz={26} fw={680} style={{ letterSpacing: "-0.02em" }}>
          {value}
        </Text>
        {extra}
      </Group>
    </Card>
  );
}

function Onboarding({ o }: { o: Props["onboarding"] }) {
  const steps = [
    { done: o.shop, label: "Connecter la boutique TikTok Shop", href: "/boutique" },
    { done: o.creators, label: "Trouver et scorer des créateurs", href: "/createurs" },
    { done: o.campaign, label: "Préparer une campagne d’invitations", href: "/campagnes/nouvelle" },
    { done: o.sent, label: "Valider les messages et envoyer", href: "/campagnes" },
  ];
  const next = steps.find((s) => !s.done);
  if (!next) return null;
  return (
    <Card padding="lg" style={{ background: "linear-gradient(120deg, var(--mantine-color-ink-0), var(--app-surface) 70%)" }}>
      <Group justify="space-between" align="flex-start" wrap="wrap">
        <Stack gap="xs">
          <Title order={3}>Mise en route</Title>
          {steps.map((s) => (
            <Group key={s.label} gap="xs">
              {s.done ? <CheckCircle size={18} weight="fill" color="var(--mantine-color-mint-6)" /> : <Circle size={18} color="var(--app-text-muted)" />}
              <Text size="sm" td={s.done ? "line-through" : undefined} c={s.done ? "dimmed" : undefined}>
                {s.label}
              </Text>
            </Group>
          ))}
        </Stack>
        <Button component={Link} href={next.href} rightSection={<ArrowRight size={16} />}>
          {next.label}
        </Button>
      </Group>
    </Card>
  );
}

export function Dashboard({ days, kpis: k, series, topCreators, products, funnel, onboarding }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const funnelStages: Stage[] = ["invited", "accepted", "sample_sent", "video_posted", "generating_sales"];
  // Cumulative funnel: a creator in "video_posted" also went through earlier stages.
  const reached = funnelStages.map((s, i) => ({ stage: s, n: funnelStages.slice(i).reduce((a, x) => a + (funnel[x] ?? 0), 0) + (i === 0 ? (funnel.declined ?? 0) + (funnel.expired ?? 0) + (funnel.stopped ?? 0) : 0) }));
  const maxReached = Math.max(1, reached[0]?.n ?? 1);

  return (
    <Stack gap="lg">
      <Onboarding o={onboarding} />
      <Group justify="space-between">
        <Title order={2}>Ventes affiliées</Title>
        <SegmentedControl
          value={String(days)}
          onChange={(v) => router.replace(`${pathname}?periode=${v}`, { scroll: false })}
          data={[
            { value: "7", label: "7 jours" },
            { value: "30", label: "30 jours" },
            { value: "90", label: "90 jours" },
          ]}
        />
      </Group>
      <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }}>
        <Stat label="GMV affilié" value={formatEuros(k.gmvCents)} extra={<Delta cur={k.gmvCents} prev={k.gmvPrevCents} />} />
        <Stat label="Commandes" value={formatNumber(k.orders)} extra={<Delta cur={k.orders} prev={k.ordersPrev} />} />
        <Stat label="Commissions versées" value={formatEuros(k.commissionCents)} />
        <Stat
          label="Taux d’acceptation"
          value={k.acceptanceRate === null ? "—" : formatPercent(k.acceptanceRate, 0)}
          extra={
            <Text size="xs" c="dimmed">
              {k.accepted}/{k.invited}
            </Text>
          }
        />
      </SimpleGrid>

      <Grid gap="lg">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Card h="100%">
            <Group justify="space-between" mb="md">
              <div>
                <Text fw={620}>Évolution des ventes</Text>
                <Text size="xs" c="dimmed">
                  GMV et commissions par jour · {k.activeCreators} créateur{k.activeCreators > 1 ? "s" : ""} ayant vendu
                </Text>
              </div>
            </Group>
            <AreaChart
              h={280}
              data={series}
              dataKey="label"
              curveType="monotone"
              withGradient
              gridAxis="y"
              tickLine="none"
              valueFormatter={(v) => formatEurosCompact(Math.round(v * 100))}
              series={[
                { name: "gmv", label: "GMV", color: "ink.6" },
                { name: "commission", label: "Commissions", color: "coral.5" },
              ]}
              xAxisProps={{ interval: days > 30 ? 13 : days > 7 ? 4 : 0 }}
              withLegend
              legendProps={{ verticalAlign: "top", height: 40 }}
            />
          </Card>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Card h="100%">
            <Text fw={620}>Entonnoir créateurs</Text>
            <Text size="xs" c="dimmed" mb="md">
              Toutes campagnes confondues
            </Text>
            <Stack gap="sm">
              {reached.map((r) => (
                <div key={r.stage}>
                  <Group justify="space-between" mb={4}>
                    <Text size="sm">{STAGE_LABELS[r.stage]}</Text>
                    <Text size="sm" fw={600}>
                      {r.n}
                    </Text>
                  </Group>
                  <Progress value={(r.n / maxReached) * 100} color={STAGE_COLORS[r.stage]} size="md" radius="xl" />
                </div>
              ))}
            </Stack>
          </Card>
        </Grid.Col>
      </Grid>

      <Grid gap="lg">
        <Grid.Col span={{ base: 12, lg: 6 }}>
          <Card padding={0} h="100%">
            <Group justify="space-between" p="lg" pb="xs">
              <Text fw={620}>Meilleurs créateurs</Text>
              <Button component={Link} href="/pipeline" variant="subtle" size="xs" rightSection={<ArrowRight size={12} />}>
                Pipeline
              </Button>
            </Group>
            <DataTable
              minHeight={160}
              noRecordsText="Pas encore de ventes sur la période"
              records={topCreators}
              idAccessor="creatorId"
              columns={[
                {
                  accessor: "handle",
                  title: "Créateur",
                  render: (c) => (
                    <Group gap="sm" wrap="nowrap">
                      <Avatar src={c.avatarUrl} size={28} radius="xl" />
                      <Text size="sm" fw={560}>
                        @{c.handle}
                      </Text>
                    </Group>
                  ),
                },
                { accessor: "orders", title: "Cmd.", textAlign: "right" },
                { accessor: "gmvCents", title: "GMV", textAlign: "right", render: (c) => formatEuros(c.gmvCents) },
                { accessor: "commissionCents", title: "Commission", textAlign: "right", render: (c) => formatEuros(c.commissionCents) },
              ]}
            />
          </Card>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 6 }}>
          <Card h="100%">
            <Text fw={620} mb="md">
              Ventes par produit
            </Text>
            {products.length === 0 ? (
              <Text size="sm" c="dimmed">
                Pas encore de ventes sur la période.
              </Text>
            ) : (
              <BarChart
                h={Math.max(160, products.length * 44)}
                data={products.map((p) => ({ produit: p.title.length > 26 ? `${p.title.slice(0, 25)}…` : p.title, GMV: p.gmvCents / 100 }))}
                dataKey="produit"
                orientation="vertical"
                yAxisProps={{ width: 170 }}
                gridAxis="none"
                valueFormatter={(v) => formatEurosCompact(Math.round(v * 100))}
                series={[{ name: "GMV", color: "ink.5" }]}
                barProps={{ radius: 6 }}
              />
            )}
          </Card>
        </Grid.Col>
      </Grid>
    </Stack>
  );
}
