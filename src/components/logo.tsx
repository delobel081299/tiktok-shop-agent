import { Group, Text } from "@mantine/core";

/** Wordmark + mark. The mark is the stage track (the product's signature), four steps done, one to go. */
export function Logo({ inverted = false, size = "md" }: { inverted?: boolean; size?: "sm" | "md" }) {
  const seg = size === "md" ? 5 : 4;
  return (
    <Group gap={10} wrap="nowrap" c={inverted ? "#eef7f3" : undefined}>
      <svg width={seg * 5 + 8} height={14} viewBox={`0 0 ${seg * 5 + 8} 14`} aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <rect key={i} x={i * (seg + 2)} y={i === 4 ? 5 : 5 - i} width={seg} height={i === 4 ? 4 : 4 + i * 2.5} rx={1} fill="currentColor" opacity={i === 4 ? 0.35 : 1} />
        ))}
      </svg>
      <Text fw={700} fz={size === "md" ? 17 : 15} c="inherit" style={{ letterSpacing: "-0.01em" }}>
        ShopAgent
      </Text>
    </Group>
  );
}
