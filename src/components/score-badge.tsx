"use client";

import { Badge, HoverCard, List, Stack, Text } from "@mantine/core";

export function scoreTone(score: number): { color: string; variant: "filled" | "light" } {
  if (score >= 75) return { color: "sapin", variant: "filled" };
  if (score >= 55) return { color: "sapin", variant: "light" };
  if (score >= 35) return { color: "ambre", variant: "light" };
  return { color: "gray", variant: "light" };
}

export function ScoreBadge({
  score,
  explanation,
  strengths,
  risks,
  source,
}: {
  score: number | null;
  explanation?: string | null;
  strengths?: string[] | null;
  risks?: string[] | null;
  source?: "ai" | "heuristic" | null;
}) {
  if (score === null) {
    return (
      <Text size="sm" c="dimmed">
        Non scoré
      </Text>
    );
  }
  const tone = scoreTone(score);
  const badge = (
    <Badge size="lg" w={44} color={tone.color} variant={tone.variant} className="sa-figure" style={{ cursor: explanation ? "help" : undefined }}>
      {score}
    </Badge>
  );
  if (!explanation) return badge;
  return (
    <HoverCard width={340} openDelay={150} position="left">
      <HoverCard.Target>{badge}</HoverCard.Target>
      <HoverCard.Dropdown>
        <Stack gap={8}>
          <Text size="xs" c="dimmed">
            {source === "ai" ? "Analyse de l’IA" : "Analyse automatique (sans IA)"}
          </Text>
          <Text size="sm">{explanation}</Text>
          {strengths && strengths.length > 0 && (
            <div>
              <Text size="xs" fw={600} c="sapin.7">
                Points forts
              </Text>
              <List size="sm" spacing={2}>
                {strengths.map((s) => (
                  <List.Item key={s}>{s}</List.Item>
                ))}
              </List>
            </div>
          )}
          {risks && risks.length > 0 && (
            <div>
              <Text size="xs" fw={600} c="brique.7">
                Points d’attention
              </Text>
              <List size="sm" spacing={2}>
                {risks.map((s) => (
                  <List.Item key={s}>{s}</List.Item>
                ))}
              </List>
            </div>
          )}
        </Stack>
      </HoverCard.Dropdown>
    </HoverCard>
  );
}
