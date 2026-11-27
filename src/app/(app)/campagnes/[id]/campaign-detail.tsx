"use client";

import { ActionIcon, Alert, Anchor, Avatar, Badge, Button, Card, Group, Menu, Modal, Progress, SimpleGrid, Stack, Text, Textarea, Title, Tooltip } from "@mantine/core";
import { modals } from "@mantine/modals";
import { ArrowLeft, ArrowsClockwise, Check, DotsThree, Kanban, PaperPlaneTilt, PencilSimple, Sparkle, Trash, X } from "@phosphor-icons/react";
import { DataTable } from "mantine-datatable";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { CreatorCell } from "@/components/creator-cell";
import { formatBps, formatCompact, formatDate, formatEurosCompact } from "@/components/format";
import { done, notifySuccess, unwrap } from "@/components/notify";
import { ScoreBadge } from "@/components/score-badge";
import { CAMPAIGN_STATUS, MESSAGE_STATUS, STAGE_COLORS } from "@/components/status";
import { STAGE_LABELS, type Stage } from "@/server/domain/pipeline";
import {
  archiveCampaignAction,
  deleteDraftCampaignAction,
  regenerateMessagesAction,
  removeCreatorsAction,
  sendCampaignAction,
  setMessageStatusAction,
  updateMessageAction,
} from "../../_actions";

interface Collab {
  id: string;
  stage: Stage;
  message: string | null;
  messageStatus: string;
  commissionBps: number;
  score: number | null;
  notes: string | null;
  creatorId: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  followerCount: number;
  gmv30dCents: number;
}

interface Props {
  canSend: boolean;
  canDelete: boolean;
  campaign: {
    id: string;
    name: string;
    status: string;
    commissionBps: number;
    tone: string;
    brief: string | null;
    offerFreeSample: boolean;
    followUpAfterDays: number;
    maxFollowUps: number;
    endsAt: string | null;
    sentAt: string | null;
  };
  products: { id: string; title: string; priceCents: number; imageUrl: string | null; commissionBps: number }[];
  collaborations: Collab[];
}

export function CampaignDetail({ canSend, canDelete, campaign, products, collaborations }: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState<Collab[]>([]);
  const [editing, setEditing] = useState<Collab | null>(null);
  const [busy, startBusy] = useTransition();
  const editable = campaign.status === "draft" || campaign.status === "review";
  const pendingMessages = collaborations.filter((c) => c.messageStatus === "pending").length;
  const approved = collaborations.filter((c) => c.messageStatus === "approved").length;
  const reviewed = collaborations.filter((c) => c.messageStatus === "approved" || c.messageStatus === "rejected").length;
  const ids = selected.map((s) => s.id);

  // While messages are being written in the background (Trigger.dev), refresh periodically.
  useEffect(() => {
    if (!editable || pendingMessages === 0) return;
    const t = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(t);
  }, [editable, pendingMessages, router]);

  const run = (fn: () => Promise<unknown>) => startBusy(async () => void (await fn()));
  const bulk = (status: "approved" | "rejected" | "draft", target: string[] | "all") =>
    run(async () => {
      if (done(await setMessageStatusAction({ campaignId: campaign.id, ids: target, status }))) setSelected([]);
    });

  const byStage = collaborations.reduce<Record<string, number>>((acc, c) => ((acc[c.stage] = (acc[c.stage] ?? 0) + 1), acc), {});

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-start" wrap="wrap">
        <Stack gap={6}>
          <Anchor component={Link} href="/campagnes" size="sm" c="dimmed">
            <Group gap={4}>
              <ArrowLeft size={14} /> Campagnes
            </Group>
          </Anchor>
          <Group gap="sm">
            <Title order={1}>{campaign.name}</Title>
            <Badge size="lg" color={CAMPAIGN_STATUS[campaign.status]?.color}>
              {CAMPAIGN_STATUS[campaign.status]?.label}
            </Badge>
          </Group>
          <Text size="sm" c="dimmed">
            Commission {formatBps(campaign.commissionBps)} · Ton {campaign.tone} · {campaign.offerFreeSample ? "Échantillon offert" : "Sans échantillon"} · Relance à J+
            {campaign.followUpAfterDays} ({campaign.maxFollowUps} max.){campaign.endsAt ? ` · Jusqu’au ${formatDate(campaign.endsAt)}` : ""}
          </Text>
        </Stack>
        <Group gap="sm">
          {!editable && (
            <Button component={Link} href={`/pipeline?campagne=${campaign.id}`} variant="default" leftSection={<Kanban size={16} />}>
              Voir le pipeline
            </Button>
          )}
          {editable && canSend && (
            <Button
              leftSection={<PaperPlaneTilt size={16} />}
              disabled={approved === 0 || pendingMessages > 0}
              loading={busy}
              onClick={() =>
                modals.openConfirmModal({
                  title: `Envoyer ${approved} invitation${approved > 1 ? "s" : ""} ?`,
                  children: (
                    <Text size="sm">
                      Les créateurs recevront une invitation en collaboration ciblée sur TikTok Shop avec le message validé. Les messages non validés ne partiront pas.
                    </Text>
                  ),
                  labels: { confirm: "Envoyer", cancel: "Annuler" },
                  onConfirm: () =>
                    run(async () => {
                      const r = unwrap(await sendCampaignAction(campaign.id));
                      if (r) notifySuccess(`${r.queued} invitations envoyées à TikTok Shop`);
                      router.refresh();
                    }),
                })
              }
            >
              Envoyer {approved > 0 ? `${approved} invitation${approved > 1 ? "s" : ""}` : "la campagne"}
            </Button>
          )}
          <Menu position="bottom-end">
            <Menu.Target>
              <ActionIcon size="lg" variant="default" aria-label="Plus d’actions">
                <DotsThree size={18} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              {editable && canDelete && (
                <Menu.Item
                  color="coral"
                  leftSection={<Trash size={14} />}
                  onClick={() =>
                    modals.openConfirmModal({
                      title: "Supprimer ce brouillon ?",
                      labels: { confirm: "Supprimer", cancel: "Annuler" },
                      confirmProps: { color: "coral" },
                      onConfirm: () =>
                        run(async () => {
                          if (done(await deleteDraftCampaignAction(campaign.id), "Brouillon supprimé")) router.push("/campagnes");
                        }),
                    })
                  }
                >
                  Supprimer le brouillon
                </Menu.Item>
              )}
              {!editable && canDelete && campaign.status !== "archived" && (
                <Menu.Item onClick={() => run(async () => unwrap(await archiveCampaignAction(campaign.id), "Campagne archivée"))}>Archiver</Menu.Item>
              )}
            </Menu.Dropdown>
          </Menu>
        </Group>
      </Group>

      <SimpleGrid cols={{ base: 1, sm: 2, lg: products.length > 2 ? 3 : 2 }}>
        {products.map((p) => (
          <Card key={p.id} padding="md">
            <Group wrap="nowrap">
              <Avatar src={p.imageUrl} radius="md" size={44} />
              <div style={{ minWidth: 0 }}>
                <Text size="sm" fw={600} truncate>
                  {p.title}
                </Text>
                <Text size="xs" c="dimmed">
                  Commission {formatBps(p.commissionBps)}
                </Text>
              </div>
            </Group>
          </Card>
        ))}
      </SimpleGrid>

      {editable ? (
        <Card padding="md">
          <Group justify="space-between" wrap="wrap" gap="sm">
            <div style={{ flex: "1 1 280px" }}>
              <Group gap="xs" mb={6}>
                <Sparkle size={16} weight="fill" color="var(--mantine-color-ink-6)" />
                <Text fw={600} size="sm">
                  {pendingMessages > 0 ? `L’IA rédige ${pendingMessages} message${pendingMessages > 1 ? "s" : ""}…` : "Relisez et validez les messages"}
                </Text>
              </Group>
              <Progress value={collaborations.length ? (reviewed / collaborations.length) * 100 : 0} size="sm" radius="xl" />
              <Text size="xs" c="dimmed" mt={6}>
                {approved} validé{approved > 1 ? "s" : ""} · {reviewed} relu{reviewed > 1 ? "s" : ""} sur {collaborations.length}
              </Text>
            </div>
            <Group gap="xs">
              <Button size="xs" variant="light" color="mint" leftSection={<Check size={14} />} onClick={() => bulk("approved", ids.length ? ids : "all")} loading={busy}>
                {ids.length ? `Valider la sélection (${ids.length})` : "Tout valider"}
              </Button>
              {ids.length > 0 && (
                <>
                  <Button size="xs" variant="light" color="coral" leftSection={<X size={14} />} onClick={() => bulk("rejected", ids)}>
                    Écarter
                  </Button>
                  <Button
                    size="xs"
                    variant="light"
                    leftSection={<ArrowsClockwise size={14} />}
                    onClick={() =>
                      run(async () => {
                        const r = unwrap(await regenerateMessagesAction({ campaignId: campaign.id, ids }));
                        if (r) notifySuccess(`${r.count} message${r.count > 1 ? "s" : ""} réécrit${r.count > 1 ? "s" : ""}`);
                        setSelected([]);
                      })
                    }
                  >
                    Réécrire
                  </Button>
                  <Button
                    size="xs"
                    variant="subtle"
                    color="gray"
                    leftSection={<Trash size={14} />}
                    onClick={() =>
                      run(async () => {
                        unwrap(await removeCreatorsAction({ campaignId: campaign.id, ids }), "Créateurs retirés de la campagne");
                        setSelected([]);
                      })
                    }
                  >
                    Retirer
                  </Button>
                </>
              )}
            </Group>
          </Group>
        </Card>
      ) : (
        <SimpleGrid cols={{ base: 2, sm: 3, md: 6 }}>
          {(["invited", "accepted", "sample_sent", "video_posted", "generating_sales", "stopped"] as Stage[]).map((s) => (
            <Card key={s} padding="md">
              <Text size="xs" c="dimmed">
                {STAGE_LABELS[s]}
              </Text>
              <Text fw={680} fz={22}>
                {byStage[s] ?? 0}
              </Text>
            </Card>
          ))}
        </SimpleGrid>
      )}

      <Card padding={0}>
        <DataTable<Collab>
          verticalSpacing="md"
          highlightOnHover
          records={collaborations}
          selectedRecords={editable ? selected : undefined}
          onSelectedRecordsChange={editable ? setSelected : undefined}
          isRecordSelectable={(r) => r.stage === "draft"}
          columns={[
            {
              accessor: "handle",
              title: "Créateur",
              width: 240,
              render: (c) => <CreatorCell handle={c.handle} displayName={c.displayName} avatarUrl={c.avatarUrl} sub={`${formatCompact(c.followerCount)} abonnés · ${formatEurosCompact(c.gmv30dCents)} / 30 j`} />,
            },
            { accessor: "score", title: "Score", textAlign: "center", width: 80, render: (c) => <ScoreBadge score={c.score} /> },
            {
              accessor: "message",
              title: editable ? "Message d’invitation" : "Message envoyé",
              render: (c) =>
                c.message ? (
                  <Text size="sm" lineClamp={3} maw={620} c={c.messageStatus === "rejected" ? "dimmed" : undefined} td={c.messageStatus === "rejected" ? "line-through" : undefined}>
                    {c.message}
                  </Text>
                ) : (
                  <Text size="sm" c="dimmed" fs="italic">
                    {c.notes ?? "Rédaction en cours…"}
                  </Text>
                ),
            },
            {
              accessor: "messageStatus",
              title: "Statut",
              width: 140,
              render: (c) =>
                editable ? (
                  <Badge color={MESSAGE_STATUS[c.messageStatus]?.color}>{MESSAGE_STATUS[c.messageStatus]?.label}</Badge>
                ) : (
                  <Badge color={STAGE_COLORS[c.stage]}>{STAGE_LABELS[c.stage]}</Badge>
                ),
            },
            {
              accessor: "actions",
              title: "",
              width: 110,
              textAlign: "right",
              hidden: !editable,
              render: (c) =>
                c.message ? (
                  <Group gap={4} justify="flex-end" wrap="nowrap">
                    <Tooltip label="Modifier">
                      <ActionIcon onClick={() => setEditing(c)} aria-label="Modifier">
                        <PencilSimple size={16} />
                      </ActionIcon>
                    </Tooltip>
                    <Tooltip label="Valider">
                      <ActionIcon color="mint" onClick={() => bulk("approved", [c.id])} aria-label="Valider" disabled={c.messageStatus === "approved"}>
                        <Check size={16} />
                      </ActionIcon>
                    </Tooltip>
                    <Tooltip label="Écarter">
                      <ActionIcon color="coral" onClick={() => bulk("rejected", [c.id])} aria-label="Écarter" disabled={c.messageStatus === "rejected"}>
                        <X size={16} />
                      </ActionIcon>
                    </Tooltip>
                  </Group>
                ) : null,
            },
          ]}
        />
      </Card>

      {campaign.brief && (
        <Alert variant="light" color="gray" title="Brief donné à l’IA">
          {campaign.brief}
        </Alert>
      )}

      <EditMessageModal collab={editing} campaignId={campaign.id} onClose={() => setEditing(null)} />
    </Stack>
  );
}

function EditMessageModal({ collab, campaignId, onClose }: { collab: Collab | null; campaignId: string; onClose: () => void }) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => setText(collab?.message ?? ""), [collab]);
  return (
    <Modal opened={Boolean(collab)} onClose={onClose} title={<Text fw={640}>Message pour @{collab?.handle}</Text>} size="lg">
      <Stack>
        <Textarea value={text} onChange={(e) => setText(e.currentTarget.value)} autosize minRows={6} maxLength={1000} />
        <Group justify="space-between">
          <Text size="xs" c={text.length > 480 ? "coral" : "dimmed"}>
            {text.length} / 480 caractères conseillés
          </Text>
          <Group gap="sm">
            <Button variant="default" onClick={onClose}>
              Annuler
            </Button>
            <Button
              loading={saving}
              onClick={async () => {
                setSaving(true);
                const ok = done(await updateMessageAction({ id: collab!.id, message: text, campaignId }), "Message enregistré et validé");
                setSaving(false);
                if (ok) onClose();
              }}
            >
              Enregistrer et valider
            </Button>
          </Group>
        </Group>
      </Stack>
    </Modal>
  );
}
