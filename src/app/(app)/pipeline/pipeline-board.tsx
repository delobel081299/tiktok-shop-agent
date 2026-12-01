"use client";

import {
  Accordion,
  ActionIcon,
  Alert,
  Anchor,
  Avatar,
  Badge,
  Button,
  Paper,
  CopyButton,
  Drawer,
  Group,
  Loader,
  Menu,
  NumberInput,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Timeline,
  Title,
  Tooltip,
} from "@mantine/core";
import {
  ArrowsClockwise,
  BellRinging,
  ChatCircleText,
  Copy,
  DotsThreeVertical,
  FastForward,
  Lightning,
  Package,
  Percent,
  Prohibit,
  VideoCamera,
} from "@phosphor-icons/react";
import { DataTable } from "mantine-datatable";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { formatBps, formatCompact, formatDateTime, formatEuros, formatRelative } from "@/components/format";
import { done, notifySuccess, unwrap } from "@/components/notify";
import { StageTrack } from "@/components/stage-track";
import { canTransition, PIPELINE_COLUMNS, STAGE_LABELS, type Stage } from "@/server/domain/pipeline";
import {
  advanceSimulationAction,
  followUpNowAction,
  listEventsAction,
  moveCollaborationAction,
  syncShopAction,
  updateCommissionAction,
} from "../_actions";
import classes from "./pipeline.module.css";

export interface Item {
  id: string;
  stage: Stage;
  campaignId: string;
  campaignName: string;
  creatorId: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  followerCount: number;
  commissionBps: number;
  score: number | null;
  gmvCents: number;
  ordersCount: number;
  commissionCents: number;
  invitedAt: string | null;
  respondedAt: string | null;
  sampleSentAt: string | null;
  videoPostedAt: string | null;
  videoUrl: string | null;
  lastSaleAt: string | null;
  followUpCount: number;
  nextFollowUpAt: string | null;
  affiliateLink: string | null;
  updatedAt: string;
}

interface Props {
  campaignId: string | null;
  isMock: boolean;
  lastSyncedAt: string | null;
  campaigns: { value: string; label: string }[];
  tasks: { id: string; handle: string; type: string; message: string; createdAt: string; collaborationId: string }[];
  items: Item[];
}

const COLUMN_HINT: Record<string, string> = {
  invited: "En attente de réponse",
  accepted: "Échantillon à expédier",
  sample_sent: "Vidéo attendue",
  video_posted: "Premières ventes attendues",
  generating_sales: "Génère des ventes",
};

function cardDetail(i: Item): string {
  switch (i.stage) {
    case "invited":
      return i.followUpCount ? `Invité ${formatRelative(i.invitedAt)}, relancé ${i.followUpCount} fois` : `Invité ${formatRelative(i.invitedAt)}`;
    case "accepted":
      return `Accepté ${formatRelative(i.respondedAt)}`;
    case "sample_sent":
      return `Échantillon ${formatRelative(i.sampleSentAt)}`;
    case "video_posted":
      return `Vidéo ${formatRelative(i.videoPostedAt)}`;
    case "generating_sales":
      return `${formatEuros(i.gmvCents)} en ${i.ordersCount} commande${i.ordersCount > 1 ? "s" : ""}`;
    default:
      return "";
  }
}

export function PipelineBoard({ campaignId, isMock, lastSyncedAt, campaigns, tasks, items }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState<Item | null>(null);
  const [syncing, startSync] = useTransition();
  const [simulating, startSim] = useTransition();
  const columns = useMemo(() => {
    const by: Record<string, Item[]> = {};
    for (const s of PIPELINE_COLUMNS) by[s] = [];
    for (const i of items) if (by[i.stage]) by[i.stage]!.push(i);
    by.generating_sales!.sort((a, b) => b.gmvCents - a.gmvCents);
    return by;
  }, [items]);
  const closed = items.filter((i) => ["declined", "expired", "stopped"].includes(i.stage));

  return (
    <Stack gap="md">
      <Group justify="space-between" wrap="wrap">
        <Group gap="sm">
          <Select
            placeholder="Toutes les campagnes"
            data={campaigns}
            value={campaignId}
            clearable
            allowDeselect
            onChange={(v) => router.replace(v ? `${pathname}?campagne=${v}` : pathname)}
            w={260}
          />
          <Text size="xs" c="dimmed">
            Synchro TikTok : {lastSyncedAt ? formatRelative(lastSyncedAt) : "jamais"}
          </Text>
        </Group>
        <Group gap="xs">
          {isMock && (
            <Menu position="bottom-end">
              <Menu.Target>
                <Button variant="default" leftSection={<FastForward size={16} />} loading={simulating}>
                  Simuler le temps
                </Button>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>Boutique de démo uniquement</Menu.Label>
                {[1, 3, 7, 14].map((d) => (
                  <Menu.Item
                    key={d}
                    onClick={() =>
                      startSim(async () => {
                        const r = unwrap(await advanceSimulationAction(d));
                        if (r)
                          notifySuccess(
                            `+${d} jour${d > 1 ? "s" : ""} : ${r.stageChanges} changement${r.stageChanges > 1 ? "s" : ""} d’étape, ${r.newOrders} commande${r.newOrders > 1 ? "s" : ""}, ${r.followUps} relance${r.followUps > 1 ? "s" : ""}`,
                          );
                        router.refresh();
                      })
                    }
                  >
                    Avancer de {d} jour{d > 1 ? "s" : ""}
                  </Menu.Item>
                ))}
              </Menu.Dropdown>
            </Menu>
          )}
          <Button
            variant="default"
            leftSection={<ArrowsClockwise size={16} />}
            loading={syncing}
            onClick={() =>
              startSync(async () => {
                const r = unwrap(await syncShopAction(undefined));
                if (r) notifySuccess(`Synchronisé : ${r.stageChanges} changement${r.stageChanges > 1 ? "s" : ""}, ${r.newOrders} nouvelle${r.newOrders > 1 ? "s" : ""} commande${r.newOrders > 1 ? "s" : ""}`);
                router.refresh();
              })
            }
          >
            Synchroniser
          </Button>
        </Group>
      </Group>

      {tasks.length > 0 && (
        <Paper withBorder p="md" bg="var(--mantine-color-ambre-light)" style={{ borderColor: "var(--mantine-color-ambre-2)" }}>
          <Text size="sm" fw={600} mb={6}>
            {tasks.length} action{tasks.length > 1 ? "s" : ""} pour vous
          </Text>
          <Stack gap={4}>
            {tasks.slice(0, 5).map((t) => (
              <Text key={t.id} size="sm">
                <strong>@{t.handle}</strong> : {t.type === "brand_reminder" ? "expédier l’échantillon." : "envoyer la relance à la main (messagerie indisponible)."}{" "}
                <Text span c="dimmed" size="xs">
                  {formatRelative(t.createdAt)}
                </Text>
              </Text>
            ))}
          </Stack>
        </Paper>
      )}

      {items.length === 0 ? (
        <Paper withBorder p="xl">
          <Text fw={600}>Aucun créateur dans le pipeline</Text>
          <Text size="sm" c="dimmed" mt={4}>
            Les créateurs apparaissent ici dès qu’une campagne est envoyée.
          </Text>
          <Button component={Link} href="/campagnes" mt="md">
            Voir les campagnes
          </Button>
        </Paper>
      ) : (
        <div className={classes.board}>
          {PIPELINE_COLUMNS.map((stage) => (
            <div key={stage} className={classes.column}>
              <div className={classes.columnHeader}>
                <Group justify="space-between" wrap="nowrap">
                  <Title order={2} size="h4" fw={650}>
                    {STAGE_LABELS[stage]}
                  </Title>
                  <Text size="sm" c="dimmed" className="sa-figure">
                    {columns[stage]!.length}
                  </Text>
                </Group>
                <Text size="xs" c="dimmed">
                  {COLUMN_HINT[stage]}
                </Text>
              </div>
              {columns[stage]!.length === 0 && (
                <Text size="sm" c="dimmed">
                  Aucun créateur à cette étape.
                </Text>
              )}
              {columns[stage]!.map((i) => (
                <div key={i.id} className={classes.card} onClick={() => setOpen(i)} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setOpen(i)}>
                  <Group gap="sm" wrap="nowrap" align="flex-start">
                    <Avatar src={i.avatarUrl} size={32} radius="xl" />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <Text size="sm" fw={600} truncate>
                        @{i.handle}
                      </Text>
                      <Text size="xs" c="dimmed" truncate>
                        {cardDetail(i)}
                      </Text>
                    </div>
                    <CardMenu item={i} />
                  </Group>
                  <Group gap={8} mt={10} justify="space-between" wrap="nowrap">
                    <StageTrack stage={i.stage} size="sm" />
                    <Group gap={6} wrap="nowrap">
                      {i.nextFollowUpAt && (
                        <Tooltip label={`Prochaine relance automatique : ${formatDateTime(i.nextFollowUpAt)}`}>
                          <BellRinging size={14} color="var(--app-text-muted)" aria-label="Relance programmée" />
                        </Tooltip>
                      )}
                      <Text size="xs" c="dimmed" className="sa-figure">
                        {formatBps(i.commissionBps)}
                      </Text>
                    </Group>
                  </Group>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {closed.length > 0 && (
        <Accordion variant="separated" radius="lg">
          <Accordion.Item value="closed">
            <Accordion.Control>
              <Text size="sm" fw={560}>
                Collaborations terminées ({closed.length})
              </Text>
            </Accordion.Control>
            <Accordion.Panel>
              <DataTable
                records={closed}
                onRowClick={({ record }) => setOpen(record)}
                columns={[
                  { accessor: "handle", title: "Créateur", render: (i) => `@${i.handle}` },
                  { accessor: "stage", title: "Statut", render: (i) => <StageTrack stage={i.stage} size="sm" withLabel /> },
                  { accessor: "campaignName", title: "Campagne" },
                  { accessor: "gmvCents", title: "Ventes", textAlign: "right", render: (i) => (i.gmvCents ? formatEuros(i.gmvCents) : "–") },
                ]}
              />
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion>
      )}

      <CollaborationDrawer item={open} onClose={() => setOpen(null)} />
    </Stack>
  );
}

function CardMenu({ item }: { item: Item }) {
  const router = useRouter();
  const move = async (to: Stage, msg: string) => {
    if (done(await moveCollaborationAction({ id: item.id, to }), msg)) router.refresh();
  };
  return (
    <Menu position="bottom-end" withinPortal>
      <Menu.Target>
        <ActionIcon size="sm" onClick={(e) => e.stopPropagation()} aria-label="Actions">
          <DotsThreeVertical size={16} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown onClick={(e) => e.stopPropagation()}>
        {canTransition(item.stage, "sample_sent") && item.stage === "accepted" && (
          <Menu.Item leftSection={<Package size={14} />} onClick={() => move("sample_sent", "Échantillon marqué comme envoyé")}>
            Échantillon envoyé
          </Menu.Item>
        )}
        {canTransition(item.stage, "video_posted") && (
          <Menu.Item leftSection={<VideoCamera size={14} />} onClick={() => move("video_posted", "Vidéo marquée comme publiée")}>
            Vidéo publiée
          </Menu.Item>
        )}
        {(item.stage === "invited" || item.stage === "sample_sent" || item.stage === "accepted") && (
          <Menu.Item
            leftSection={<ChatCircleText size={14} />}
            onClick={async () => {
              const r = unwrap(await followUpNowAction(item.id));
              if (r) notifySuccess(r.delivered ? "Relance envoyée sur TikTok" : "Relance rédigée : à envoyer manuellement");
              router.refresh();
            }}
          >
            Relancer maintenant
          </Menu.Item>
        )}
        <Menu.Divider />
        <Menu.Item color="brique" leftSection={<Prohibit size={14} />} onClick={() => move("stopped", "Collaboration arrêtée")}>
          Arrêter la collaboration
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}

type EventRow = { id: string; type: string; fromStage: Stage | null; toStage: Stage | null; payload: Record<string, unknown> | null; createdAt: Date };

function CollaborationDrawer({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const router = useRouter();
  const [events, setEvents] = useState<EventRow[] | null>(null);
  const [commission, setCommission] = useState<number | string>(15);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!item) return;
    setEvents(null);
    setCommission(item.commissionBps / 100);
    void listEventsAction(item.id).then((r) => setEvents(r.ok ? (r.data as EventRow[]) : []));
  }, [item]);

  const label = (e: EventRow) => {
    if (e.type === "stage_change") return `${e.fromStage ? STAGE_LABELS[e.fromStage] : "–"} → ${e.toStage ? STAGE_LABELS[e.toStage] : "–"}`;
    if (e.type === "follow_up") return e.payload?.delivered ? `Relance n°${String(e.payload?.attempt ?? "")} envoyée` : "Relance à envoyer manuellement";
    if (e.type === "brand_reminder") return "Rappel : expédier l’échantillon";
    if (e.type === "commission_change") return `Commission ${formatBps(Number(e.payload?.from))} → ${formatBps(Number(e.payload?.to))}`;
    return e.type;
  };

  return (
    <Drawer opened={Boolean(item)} onClose={onClose} position="right" size="md" title={item ? <Text fw={640}>@{item.handle}</Text> : null}>
      {item && (
        <Stack gap="lg">
          <Group>
            <Avatar src={item.avatarUrl} size={56} radius="xl" />
            <div>
              <Text fw={600}>{item.displayName}</Text>
              <Text size="sm" c="dimmed">
                {formatCompact(item.followerCount)} abonnés, campagne « {item.campaignName} »
              </Text>
              <div style={{ marginTop: 8 }}>
                <StageTrack stage={item.stage} withLabel />
              </div>
            </div>
          </Group>
          <SimpleGrid cols={3} spacing={0} style={{ borderTop: "1px solid var(--app-border)", borderBottom: "1px solid var(--app-border)" }} py="sm">
            {[
              ["Ventes", formatEuros(item.gmvCents)],
              ["Commandes", String(item.ordersCount)],
              ["Commissions", formatEuros(item.commissionCents)],
            ].map(([label, value]) => (
              <div key={label}>
                <Text size="xs" c="dimmed">
                  {label}
                </Text>
                <Text fw={600} className="sa-figure">
                  {value}
                </Text>
              </div>
            ))}
          </SimpleGrid>

          {item.videoUrl && (
            <Anchor href={item.videoUrl} target="_blank" size="sm">
              <Group gap={6}>
                <VideoCamera size={16} /> Voir la vidéo publiée
              </Group>
            </Anchor>
          )}
          {item.affiliateLink && (
            <Group gap="xs" wrap="nowrap">
              <Text size="sm" c="dimmed" truncate style={{ flex: 1, minWidth: 0 }}>
                {item.affiliateLink}
              </Text>
              <CopyButton value={item.affiliateLink}>
                {({ copied, copy }) => (
                  <Button size="compact-xs" variant="light" leftSection={<Copy size={12} />} onClick={copy}>
                    {copied ? "Copié" : "Lien d’affiliation"}
                  </Button>
                )}
              </CopyButton>
            </Group>
          )}

          {!["declined", "expired", "stopped", "draft"].includes(item.stage) && (
            <div>
              <Text size="sm" fw={600} mb="xs">
                Commission du créateur
              </Text>
              <Group align="flex-end" wrap="nowrap">
                <NumberInput value={commission} onChange={setCommission} suffix=" %" min={1} max={80} decimalScale={1} leftSection={<Percent size={14} />} style={{ flex: 1, minWidth: 0 }} />
                <Button
                  loading={saving}
                  disabled={Number(commission) * 100 === item.commissionBps}
                  onClick={async () => {
                    setSaving(true);
                    const ok = done(await updateCommissionAction({ id: item.id, commissionPercent: Number(commission) }), "Commission mise à jour sur TikTok Shop");
                    setSaving(false);
                    if (ok) router.refresh();
                  }}
                >
                  Appliquer
                </Button>
              </Group>
            </div>
          )}

          <div>
            <Title order={3} size="h4" mb="sm">
              Historique
            </Title>
            {events === null ? (
              <Loader size="sm" />
            ) : events.length === 0 ? (
              <Text size="sm" c="dimmed">
                Aucun événement.
              </Text>
            ) : (
              <Timeline bulletSize={20} lineWidth={2}>
                {events.map((e) => (
                  <Timeline.Item key={e.id} bullet={e.type === "follow_up" ? <ChatCircleText size={11} /> : <Lightning size={11} />} title={<Text size="sm">{label(e)}</Text>}>
                    {typeof e.payload?.message === "string" && e.type === "follow_up" && (
                      <Text size="xs" c="dimmed" mt={2} lineClamp={3}>
                        « {e.payload.message} »
                      </Text>
                    )}
                    <Text size="xs" c="dimmed" mt={2}>
                      {formatDateTime(e.createdAt)}
                    </Text>
                  </Timeline.Item>
                ))}
              </Timeline>
            )}
          </div>
        </Stack>
      )}
    </Drawer>
  );
}
