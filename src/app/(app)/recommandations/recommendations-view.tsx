"use client";

import { Avatar, Badge, Button, Card, Group, SimpleGrid, Stack, Switch, Text, ThemeIcon, Title } from "@mantine/core";
import { ArrowFatLinesUp, ChatCircleDots, Check, HandPalm, Sparkle, X } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { formatBps, formatDateTime, formatEuros } from "@/components/format";
import { done, notifySuccess, unwrap } from "@/components/notify";
import { applyRecommendationAction, dismissRecommendationAction, generateRecommendationsAction } from "../_actions";

interface Reco {
  id: string;
  kind: "raise_commission" | "follow_up" | "stop";
  title: string;
  rationale: string;
  status: "open" | "applied" | "dismissed";
  suggestedCommissionBps: number | null;
  source: "ai" | "heuristic";
  handle: string | null;
  avatarUrl: string | null;
  currentCommissionBps: number | null;
  gmvCents: number | null;
}

const KIND = {
  raise_commission: { label: "Augmenter la commission", color: "mint", icon: ArrowFatLinesUp, action: "Appliquer la hausse" },
  follow_up: { label: "Relancer", color: "ink", icon: ChatCircleDots, action: "Envoyer une relance" },
  stop: { label: "Arrêter", color: "coral", icon: HandPalm, action: "Arrêter la collaboration" },
} as const;

export function RecommendationsView({
  aiEnabled,
  week,
  summary,
  summarySource,
  emailedAt,
  recommendations,
}: {
  aiEnabled: boolean;
  week: string | null;
  summary: string | null;
  summarySource: "ai" | "heuristic" | null;
  emailedAt: string | null;
  recommendations: Reco[];
}) {
  const router = useRouter();
  const [sendEmail, setSendEmail] = useState(false);
  const [generating, startGen] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const open = recommendations.filter((r) => r.status === "open");
  const resolved = recommendations.filter((r) => r.status !== "open");

  const generate = () =>
    startGen(async () => {
      const r = unwrap(await generateRecommendationsAction({ sendEmail }));
      if (r) notifySuccess(`${r.count} recommandation${r.count > 1 ? "s" : ""} générée${r.count > 1 ? "s" : ""}${sendEmail ? " · rapport envoyé par e-mail" : ""}`);
      router.refresh();
    });

  return (
    <Stack gap="lg">
      <Card padding="lg" style={{ background: "linear-gradient(120deg, var(--mantine-color-ink-0), var(--app-surface) 65%)" }}>
        <Group justify="space-between" align="flex-start" wrap="wrap" gap="md">
          <Stack gap={6} style={{ flex: "1 1 420px" }}>
            <Group gap="xs">
              <ThemeIcon variant="light" radius="md" size="md">
                <Sparkle size={16} weight="fill" />
              </ThemeIcon>
              <Text fw={640}>{week ?? "Aucune analyse pour l’instant"}</Text>
              {summarySource && <Badge size="sm">{summarySource === "ai" ? "Rédigé par l’IA" : "Analyse automatique"}</Badge>}
            </Group>
            <Text size="sm">{summary ?? "Lancez une première analyse : l’agent étudie les performances de chaque créateur et propose des actions concrètes."}</Text>
            {emailedAt && (
              <Text size="xs" c="dimmed">
                Rapport envoyé par e-mail le {formatDateTime(emailedAt)}
              </Text>
            )}
          </Stack>
          <Stack gap="xs" align="flex-end">
            <Button leftSection={<Sparkle size={16} weight="fill" />} variant="gradient" loading={generating} onClick={generate}>
              {week ? "Relancer l’analyse" : "Analyser maintenant"}
            </Button>
            <Switch size="xs" label="Envoyer aussi le rapport par e-mail" checked={sendEmail} onChange={(e) => setSendEmail(e.currentTarget.checked)} />
            {!aiEnabled && (
              <Text size="xs" c="dimmed" maw={260} ta="right">
                Sans clé IA, les justifications viennent du moteur de règles.
              </Text>
            )}
          </Stack>
        </Group>
      </Card>

      {open.length > 0 && (
        <SimpleGrid cols={{ base: 1, md: 2, xl: 3 }}>
          {open.map((r) => {
            const k = KIND[r.kind];
            return (
              <Card key={r.id} padding="lg">
                <Stack gap="sm" h="100%">
                  <Group justify="space-between" wrap="nowrap">
                    <Badge color={k.color} leftSection={<k.icon size={12} weight="bold" />}>
                      {k.label}
                    </Badge>
                    {r.source === "ai" && <Sparkle size={14} weight="fill" color="var(--mantine-color-ink-5)" />}
                  </Group>
                  <Group gap="sm" wrap="nowrap">
                    <Avatar src={r.avatarUrl} radius="xl" size={36} />
                    <Text fw={620} size="sm">
                      {r.title}
                    </Text>
                  </Group>
                  <Text size="sm" c="dimmed" style={{ flex: 1 }}>
                    {r.rationale}
                  </Text>
                  {r.kind === "raise_commission" && r.currentCommissionBps !== null && r.suggestedCommissionBps && (
                    <Text size="xs" c="dimmed">
                      {formatBps(r.currentCommissionBps)} → <strong>{formatBps(r.suggestedCommissionBps)}</strong> · {formatEuros(r.gmvCents ?? 0)} générés au total
                    </Text>
                  )}
                  <Group gap="xs" mt="xs">
                    <Button
                      size="xs"
                      color={k.color}
                      leftSection={<Check size={14} />}
                      loading={busy === r.id}
                      onClick={async () => {
                        setBusy(r.id);
                        const ok = done(await applyRecommendationAction(r.id), "Recommandation appliquée");
                        setBusy(null);
                        if (ok) router.refresh();
                      }}
                    >
                      {k.action}
                    </Button>
                    <Button
                      size="xs"
                      variant="subtle"
                      color="gray"
                      leftSection={<X size={14} />}
                      onClick={async () => {
                        if (done(await dismissRecommendationAction(r.id))) router.refresh();
                      }}
                    >
                      Ignorer
                    </Button>
                  </Group>
                </Stack>
              </Card>
            );
          })}
        </SimpleGrid>
      )}

      {week && open.length === 0 && (
        <Card padding="xl">
          <Text ta="center" c="dimmed">
            Rien à signaler cette semaine : toutes les recommandations ont été traitées.
          </Text>
        </Card>
      )}

      {resolved.length > 0 && (
        <div>
          <Title order={4} mb="sm">
            Déjà traitées
          </Title>
          <Stack gap="xs">
            {resolved.map((r) => (
              <Group key={r.id} gap="sm">
                <Badge color={r.status === "applied" ? "mint" : "gray"} variant="light" size="sm">
                  {r.status === "applied" ? "Appliquée" : "Ignorée"}
                </Badge>
                <Text size="sm" c="dimmed">
                  {r.title}
                </Text>
              </Group>
            ))}
          </Stack>
        </div>
      )}
    </Stack>
  );
}
