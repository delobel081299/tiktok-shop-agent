import { Center, Paper, Stack } from "@mantine/core";
import { Logo } from "./logo";

export function CenteredShell({ children, width = 460 }: { children: React.ReactNode; width?: number }) {
  return (
    <Center mih="100dvh" p="md" style={{ background: "var(--app-canvas)" }}>
      <Stack gap="lg" w="100%" maw={width}>
        <Logo />
        <Paper withBorder p={{ base: "lg", sm: "xl" }}>
          {children}
        </Paper>
      </Stack>
    </Center>
  );
}
