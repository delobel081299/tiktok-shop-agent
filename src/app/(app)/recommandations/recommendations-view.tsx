"use client";

import { Avatar, Badge, Button, Group, Paper, Stack, Switch, Text, Title } from "@mantine/core";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { formatBps, formatDateTime, formatEuros } from "@/components/format";
import { done, notifySuccess, unwrap } from "@/components/notify";
import { applyRecommendationAction, dismissRecommendationAction, generateRecommendationsAction } from "../_actions";
import classes from "./recommendations.module.css";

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
  raise_commission: { label: "Augmenter la commission", color: "sapin", action: "Appliquer la hausse", variant: "filled" as const },
  follow_up: { label: "Relancer", color: "ambre", action: "Envoyer la relance", variant: "light" as const },
  stop: { label: "Arrêter", color: "brique", action: "Arrêter la collaboration", variant: "light" as const },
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
  const counts = (["raise_commission", "follow_up", "stop"] as const).map((k) => [k, open.filter((r) => r.kind === k).length] as const);

  const generate = () =>
    startGen(async () => {
      const r = unwrap(await generateRecommendationsAction({ sendEmail }));
      if (r) notifySuccess(`${r.count} recommandation${r.count > 1 ? "s" : ""} générée${r.count > 1 ? "s" : ""}${sendEmail ? ", rapport envoyé par e-mail" : ""}`);
      router.refresh();
    });

  return (
    <Stack gap="lg">
      <Paper withBorder p="lg">
        <Group justify="space-between" align="flex-start" wrap="wrap" gap="lg">
          <Stack gap={8} style={{ flex: "1 1 460px" }} maw="72ch">
            <Title order={2} size="h3">
              {week ?? "Pas encore d’analyse"}
            </Title>
            <Text size="sm">{summary ?? "Lancez une première analyse : l’agent étudie chaque créateur et propose des actions concrètes."}</Text>
            <Text size="xs" c="dimmed">
              {summarySource === "ai" ? "Synthèse rédigée par l’IA." : summarySource === "heuristic" ? "Synthèse automatique (sans IA)." : ""}
              {emailedAt ? ` Rapport envoyé par e-mail le ${formatDateTime(emailedAt)}.` : ""}
            </Text>
          </Stack>
          <Stack gap="xs" align="flex-end">
            <Button loading={generating} onClick={generate}>
              {week ? "Relancer l’analyse" : "Analyser maintenant"}
            </Button>
            <Switch size="xs" label="Envoyer aussi le rapport par e-mail" checked={sendEmail} onChange={(e) => setSendEmail(e.currentTarget.checked)} />
            {!aiEnabled && (
              <Text size="xs" c="dimmed" maw={260} ta="right">
                Sans clé d’API, les justifications viennent du moteur de règles.
              </Text>
            )}
          </Stack>
        </Group>
      </Paper>

      {open.length > 0 && (
        <Paper withBorder>
          <Group gap="lg" px="lg" py="sm" className={classes.head}>
            <Text size="sm" fw={600}>
              {open.length} action{open.length > 1 ? "s" : ""} à traiter
            </Text>
            {counts
              .filter(([, n]) => n > 0)
              .map(([k, n]) => (
                <Text key={k} size="sm" c="dimmed">
                  {KIND[k].label} : {n}
                </Text>
              ))}
          </Group>
          {open.map((r) => {
            const k = KIND[r.kind];
            return (
              <div key={r.id} className={classes.row}>
                <Avatar src={r.avatarUrl} radius="xl" size={36} />
                <div style={{ minWidth: 0 }}>
                  <Group gap="sm" mb={4} wrap="wrap">
                    <Text fw={600} size="sm">
                      {r.title}
                    </Text>
                    <Badge color={k.color} variant="light">
                      {k.label}
                    </Badge>
                  </Group>
                  <Text size="sm" c="dimmed" maw="80ch">
                    {r.rationale}
                  </Text>
                  {r.kind === "raise_commission" && r.currentCommissionBps !== null && r.suggestedCommissionBps && (
                    <Text size="xs" c="dimmed" mt={4}>
                      Commission actuelle {formatBps(r.currentCommissionBps)}, proposée {formatBps(r.suggestedCommissionBps)}. {formatEuros(r.gmvCents ?? 0)} de ventes au total.
                    </Text>
                  )}
                </div>
                <Group gap="xs" wrap="nowrap" className={classes.actions}>
                  <Button
                    size="xs"
                    color={k.color}
                    variant={k.variant}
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
                    onClick={async () => {
                      if (done(await dismissRecommendationAction(r.id))) router.refresh();
                    }}
                  >
                    Ignorer
                  </Button>
                </Group>
              </div>
            );
          })}
        </Paper>
      )}

      {week && open.length === 0 && (
        <Paper withBorder p="lg">
          <Text size="sm">Toutes les recommandations de la semaine ont été traitées.</Text>
        </Paper>
      )}

      {resolved.length > 0 && (
        <div>
          <Title order={2} size="h4" mb="sm">
            Déjà traitées
          </Title>
          <Stack gap={6}>
            {resolved.map((r) => (
              <Group key={r.id} gap="sm">
                <Badge color={r.status === "applied" ? "sapin" : "gray"} variant="light" size="sm">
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
