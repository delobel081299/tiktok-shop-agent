"use client";

import { Button, Code, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);
  return (
    <Paper withBorder p="xl" maw={640}>
      <Stack gap="sm">
        <Title order={1} size="h2">
          Cette page n’a pas pu se charger
        </Title>
        <Text size="sm" c="dimmed">
          Une erreur est survenue en récupérant vos données. Réessayez ; si le problème continue, transmettez la référence ci-dessous au support.
        </Text>
        {error.digest && (
          <Text size="sm">
            Référence : <Code>{error.digest}</Code>
          </Text>
        )}
        <Group mt="xs">
          <Button onClick={reset}>Réessayer</Button>
          <Button variant="default" component="a" href="/tableau-de-bord">
            Retour au tableau de bord
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}
