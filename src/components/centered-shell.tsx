import { Box, Center, Stack } from "@mantine/core";
import { Logo } from "./logo";

export function CenteredShell({ children, width = 460 }: { children: React.ReactNode; width?: number }) {
  return (
    <Center mih="100dvh" p="md" style={{ background: "var(--app-canvas)" }}>
      <Stack gap="xl" w="100%" maw={width}>
        <Logo />
        <Box p={{ base: "lg", sm: "xl" }} style={{ background: "var(--app-surface)", border: "1px solid var(--app-border)", borderRadius: 18, boxShadow: "var(--mantine-shadow-md)" }}>
          {children}
        </Box>
      </Stack>
    </Center>
  );
}
