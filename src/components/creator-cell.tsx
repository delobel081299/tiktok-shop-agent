import { Avatar, Group, Text } from "@mantine/core";

export function CreatorCell({ handle, displayName, avatarUrl, sub }: { handle: string; displayName?: string; avatarUrl: string | null; sub?: React.ReactNode }) {
  return (
    <Group gap="sm" wrap="nowrap">
      <Avatar src={avatarUrl} radius="xl" size={36} color="sapin">
        {handle.slice(0, 1).toUpperCase()}
      </Avatar>
      <div style={{ minWidth: 0 }}>
        <Text size="sm" fw={600} truncate>
          @{handle}
        </Text>
        <Text size="xs" c="dimmed" truncate maw={220}>
          {sub ?? displayName}
        </Text>
      </div>
    </Group>
  );
}
