import { Paper, Skeleton, Stack } from "@mantine/core";

/** Loading state shaped like the screens it precedes: a title, a strip, a table. */
export default function Loading() {
  return (
    <Stack gap="lg" aria-busy="true" aria-label="Chargement">
      <Skeleton h={28} w={240} radius="sm" />
      <Skeleton h={96} radius="lg" />
      <Paper withBorder p="lg">
        <Stack gap="md">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} h={18} radius="sm" w={`${92 - i * 6}%`} />
          ))}
        </Stack>
      </Paper>
    </Stack>
  );
}
