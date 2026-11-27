"use client";

import { Badge, Group, HoverCard, List, Stack, Text } from "@mantine/core";
import { Sparkle } from "@phosphor-icons/react";

export function scoreColor(score: number) {
  return score >= 75 ? "mint" : score >= 55 ? "ink" : score >= 35 ? "yellow" : "gray";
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
  if (score === null) return <Text size="sm" c="dimmed">—</Text>;
  const badge = (
    <Badge size="lg" color={scoreColor(score)} variant="light" leftSection={source === "ai" ? <Sparkle size={12} weight="fill" /> : null} style={{ cursor: explanation ? "help" : undefined }}>
      {score}
    </Badge>
  );
  if (!explanation) return badge;
  return (
    <HoverCard width={340} shadow="md" openDelay={150} position="left">
      <HoverCard.Target>{badge}</HoverCard.Target>
      <HoverCard.Dropdown>
        <Stack gap="xs">
          <Group gap={6}>
            <Text size="xs" c="dimmed" fw={600} tt="uppercase">
              {source === "ai" ? "Analyse IA" : "Analyse automatique"}
            </Text>
          </Group>
          <Text size="sm">{explanation}</Text>
          {strengths && strengths.length > 0 && (
            <List size="sm" spacing={2} c="mint.8">
              {strengths.map((s) => (
                <List.Item key={s}>{s}</List.Item>
              ))}
            </List>
          )}
          {risks && risks.length > 0 && (
            <List size="sm" spacing={2} c="coral.7">
              {risks.map((s) => (
                <List.Item key={s}>{s}</List.Item>
              ))}
            </List>
          )}
        </Stack>
      </HoverCard.Dropdown>
    </HoverCard>
  );
}
