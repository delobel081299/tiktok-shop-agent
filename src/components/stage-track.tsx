import { Group, Text } from "@mantine/core";
import { PIPELINE_COLUMNS, STAGE_LABELS, type Stage } from "@/server/domain/pipeline";
import classes from "./stage-track.module.css";

/** Index (1..5) of the furthest main-track stage reached; terminal stages report where they stopped. */
export function stageProgress(stage: Stage, reached?: number): number {
  const i = PIPELINE_COLUMNS.indexOf(stage);
  if (i >= 0) return i + 1;
  if (stage === "declined" || stage === "expired") return 1;
  return reached ?? 0;
}

/**
 * The signature: a collaboration's progress as five connected segments
 * (Invité → Accepté → Échantillon → Vidéo → Ventes). Ended collaborations turn brique.
 */
export function StageTrack({
  stage,
  reached,
  size = "md",
  withLabel = false,
}: {
  stage: Stage;
  reached?: number;
  size?: "sm" | "md" | "lg";
  withLabel?: boolean;
}) {
  const filled = stageProgress(stage, reached);
  const ended = stage === "declined" || stage === "expired" || stage === "stopped";
  const track = (
    <span className={classes.track} data-size={size} data-ended={ended || undefined} role="img" aria-label={`Étape : ${STAGE_LABELS[stage]} (${filled} sur 5)`}>
      {PIPELINE_COLUMNS.map((s, i) => (
        <span key={s} className={classes.seg} data-filled={i < filled || undefined} />
      ))}
    </span>
  );
  if (!withLabel) return track;
  return (
    <Group gap={10} wrap="nowrap">
      {track}
      <Text size="sm" c={ended ? "brique.7" : undefined} fw={stage === "generating_sales" ? 600 : 400}>
        {STAGE_LABELS[stage]}
      </Text>
    </Group>
  );
}
