"use client";

import { AreaChart } from "@mantine/charts";
import { Anchor, Avatar, Button, Checkbox, Grid, Group, Paper, SegmentedControl, Stack, Text, Title } from "@mantine/core";
import { DataTable } from "@/components/data-table";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { formatEuros, formatEurosCompact, formatNumber, formatPercent } from "@/components/format";
import { StageTrack } from "@/components/stage-track";
import { PIPELINE_COLUMNS, STAGE_LABELS, type Stage } from "@/server/domain/pipeline";
import type { Kpis } from "@/server/services/analytics";
import classes from "./dashboard.module.css";

interface Props {
  days: number;
  kpis: Kpis;
  series: { day: string; label: string; gmv: number; commission: number; orders: number }[];
  topCreators: { creatorId: string; handle: string; displayName: string; avatarUrl: string | null; gmvCents: number; orders: number; commissionCents: number; stage: Stage }[];
  products: { productId: string; title: string; imageUrl: string | null; gmvCents: number; orders: number; units: number; commissionCents: number; creators: number }[];
  funnel: Record<string, number>;
  onboarding: { shop: boolean; creators: boolean; campaign: boolean; sent: boolean };
}

function delta(cur: number, prev: number, days: number): string {
  if (prev === 0) return cur > 0 ? `Pas de ventes sur les ${days} jours précédents` : "Aucune vente pour l’instant";
  const d = (cur - prev) / prev;
  return `${d >= 0 ? "+" : "−"}${formatPercent(Math.abs(d), 0)} par rapport aux ${days} jours précédents`;
}

function Onboarding({ o }: { o: Props["onboarding"] }) {
  const steps = [
    { done: o.shop, label: "Connecter la boutique TikTok Shop", href: "/boutique" },
    { done: o.creators, label: "Trouver et noter des créateurs", href: "/createurs" },
    { done: o.campaign, label: "Préparer une campagne d’invitations", href: "/campagnes/nouvelle" },
    { done: o.sent, label: "Valider les messages et envoyer", href: "/campagnes" },
  ];
  const next = steps.find((s) => !s.done);
  if (!next) return null;
  return (
    <Paper withBorder p="lg">
      <Group justify="space-between" align="flex-start" wrap="wrap" gap="lg">
        <Stack gap={10}>
          <Title order={2} size="h3">
            Mise en route
          </Title>
          {steps.map((s) => (
            <Checkbox key={s.label} checked={s.done} readOnly label={s.label} color="sapin" styles={{ label: { textDecoration: s.done ? "line-through" : undefined, color: s.done ? "var(--app-text-muted)" : undefined } }} />
          ))}
        </Stack>
        <Button component={Link} href={next.href}>
          {next.label}
        </Button>
      </Group>
    </Paper>
  );
}

export function Dashboard({ days, kpis: k, series, topCreators, products, funnel, onboarding }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  // Cumulative: a creator at "Vidéo" went through every earlier stage.
  const ended = (funnel.declined ?? 0) + (funnel.expired ?? 0) + (funnel.stopped ?? 0);
  const reached = PIPELINE_COLUMNS.map((s, i) => ({
    stage: s,
    n: PIPELINE_COLUMNS.slice(i).reduce((a, x) => a + (funnel[x] ?? 0), 0) + (i === 0 ? ended : 0),
  }));
  const max = Math.max(1, reached[0]!.n);

  return (
    <Stack gap="lg">
      <Onboarding o={onboarding} />

      <Group justify="space-between" align="center">
        <Title order={2} size="h3">
          Sur {days} jours
        </Title>
        <SegmentedControl
          size="xs"
          value={String(days)}
          onChange={(v) => router.replace(`${pathname}?periode=${v}`, { scroll: false })}
          data={[
            { value: "7", label: "7 jours" },
            { value: "30", label: "30 jours" },
            { value: "90", label: "90 jours" },
          ]}
        />
      </Group>

      <div className={classes.strip}>
        <div className={classes.cell}>
          <Text size="sm" c="dimmed">
            Ventes affiliées (GMV)
          </Text>
          <div className={classes.figure}>{formatEuros(k.gmvCents)}</div>
          <Text size="xs" c="dimmed" mt={6}>
            {delta(k.gmvCents, k.gmvPrevCents, days)}
          </Text>
        </div>
        <div className={classes.cell}>
          <Text size="sm" c="dimmed">
            Commandes
          </Text>
          <div className={classes.figure}>{formatNumber(k.orders)}</div>
          <Text size="xs" c="dimmed" mt={6}>
            {delta(k.orders, k.ordersPrev, days)}
          </Text>
        </div>
        <div className={classes.cell}>
          <Text size="sm" c="dimmed">
            Commissions dues
          </Text>
          <div className={classes.figure}>{formatEuros(k.commissionCents)}</div>
          <Text size="xs" c="dimmed" mt={6}>
            {k.activeCreators} créateur{k.activeCreators > 1 ? "s" : ""} ayant vendu
          </Text>
        </div>
        <div className={classes.cell}>
          <Text size="sm" c="dimmed">
            Taux d’acceptation
          </Text>
          <div className={classes.figure}>{k.acceptanceRate === null ? "–" : formatPercent(k.acceptanceRate, 0)}</div>
          <Text size="xs" c="dimmed" mt={6}>
            {k.accepted} acceptations sur {k.invited} invitations
          </Text>
        </div>
      </div>

      <Grid gap="lg">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Paper withBorder h="100%">
            <div className={classes.panelHead}>
              <Title order={2} size="h3">
                Ventes par jour
              </Title>
            </div>
            <div style={{ padding: "0 12px 16px 4px" }}>
              <AreaChart
                h={260}
                data={series}
                dataKey="label"
                curveType="monotone"
                withDots={false}
                fillOpacity={0.12}
                gridAxis="y"
                tickLine="none"
                strokeWidth={2}
                valueFormatter={(v) => formatEurosCompact(Math.round(v * 100))}
                series={[
                  { name: "gmv", label: "GMV", color: "sapin.6" },
                  { name: "commission", label: "Commissions", color: "gray.5" },
                ]}
                xAxisProps={{ interval: days > 30 ? 13 : days > 7 ? 4 : 0 }}
                withLegend
                legendProps={{ verticalAlign: "top", height: 36 }}
              />
            </div>
          </Paper>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Paper withBorder h="100%" p="lg" pt={18}>
            <Group justify="space-between" mb="sm">
              <Title order={2} size="h3">
                Où en sont vos créateurs
              </Title>
            </Group>
            {reached.map((r) => (
              <div key={r.stage} className={classes.funnelRow}>
                <Text size="sm">{STAGE_LABELS[r.stage]}</Text>
                <div className={classes.bar}>
                  <div className={classes.barFill} style={{ width: `${(r.n / max) * 100}%` }} />
                </div>
                <Text size="sm" fw={600} ta="right" className="sa-figure">
                  {r.n}
                </Text>
              </div>
            ))}
            <Anchor component={Link} href="/pipeline" size="sm" mt="sm" display="inline-block">
              Ouvrir le pipeline
            </Anchor>
          </Paper>
        </Grid.Col>
      </Grid>

      <Grid gap="lg">
        <Grid.Col span={{ base: 12, lg: 7 }}>
          <Paper withBorder h="100%">
            <div className={classes.panelHead}>
              <Title order={2} size="h3">
                Meilleurs créateurs
              </Title>
            </div>
            <DataTable
              minHeight={160}
              noRecordsText="Pas encore de ventes sur la période"
              records={topCreators}
              idAccessor="creatorId"
              verticalSpacing="sm"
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
                { accessor: "stage", title: "Étape", render: (c) => <StageTrack stage={c.stage} size="sm" /> },
                { accessor: "orders", title: "Commandes", textAlign: "right" },
                { accessor: "gmvCents", title: "GMV", textAlign: "right", render: (c) => formatEuros(c.gmvCents) },
                { accessor: "commissionCents", title: "Commission", textAlign: "right", render: (c) => formatEuros(c.commissionCents) },
              ]}
            />
          </Paper>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 5 }}>
          <Paper withBorder h="100%">
            <div className={classes.panelHead}>
              <Title order={2} size="h3">
                Ventes par produit
              </Title>
            </div>
            <DataTable
              minHeight={160}
              noRecordsText="Pas encore de ventes sur la période"
              records={products}
              idAccessor="productId"
              verticalSpacing="sm"
              columns={[
                {
                  accessor: "title",
                  title: "Produit",
                  render: (p) => (
                    <Text size="sm" lineClamp={1}>
                      {p.title}
                    </Text>
                  ),
                },
                { accessor: "units", title: "Unités", textAlign: "right" },
                { accessor: "gmvCents", title: "GMV", textAlign: "right", render: (p) => formatEuros(p.gmvCents) },
              ]}
            />
          </Paper>
        </Grid.Col>
      </Grid>
    </Stack>
  );
}
