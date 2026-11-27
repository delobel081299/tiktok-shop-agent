import { Group, Text } from "@mantine/core";

export function Logo({ inverted = false, size = "lg" }: { inverted?: boolean; size?: "md" | "lg" }) {
  const px = size === "lg" ? 30 : 26;
  return (
    <Group gap={10} wrap="nowrap">
      <svg width={px} height={px} viewBox="0 0 32 32" aria-hidden>
        <defs>
          <linearGradient id="sa-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#776cc6" />
            <stop offset="1" stopColor="#ef5649" />
          </linearGradient>
        </defs>
        <rect width="32" height="32" rx="9" fill="url(#sa-g)" />
        <path d="M11 20.5c1.2 1.3 3 2 5 2 2.9 0 5-1.4 5-3.6 0-4.6-9.6-2.6-9.6-6.9 0-1.7 1.7-3 4.3-3 1.7 0 3.2.6 4.2 1.6" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <Text fw={680} fz={size === "lg" ? 19 : 17} c={inverted ? "white" : undefined} style={{ letterSpacing: "-0.01em" }}>
        ShopAgent
      </Text>
    </Group>
  );
}
