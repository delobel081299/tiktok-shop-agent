import type { Metadata } from "next";
import { Alert, Badge, Button, Card, Group, Stack, Text, Title } from "@mantine/core";
import { CenteredShell } from "@/components/centered-shell";
import { requireUser } from "@/server/auth/context";
import { MOCK_SHOPS } from "@/server/tiktok/mock/data";

export const metadata: Metadata = { title: "Autoriser l’accès (simulation)" };

/**
 * Simulated TikTok Shop consent screen (mock client only). In production the brand is sent to
 * TikTok's own authorization page instead.
 */
export default async function SimulatedTikTokConsent({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  await requireUser();
  const { state } = await searchParams;
  const nonce = Math.random().toString(36).slice(2, 10);
  return (
    <CenteredShell width={520}>
      <Stack gap="lg">
        <div>
          <Badge color="brique" mb="xs">
            Simulation TikTok Shop
          </Badge>
          <Title order={2}>Autoriser ShopAgent</Title>
          <Text c="dimmed" size="sm" mt={4}>
            ShopAgent demande l’accès à votre boutique : produits, affiliation (créateurs, collaborations, commandes affiliées) et messagerie créateurs.
          </Text>
        </div>
        <Alert variant="light" color="sapin">
          Écran de démonstration : choisissez une boutique fictive. Avec le vrai client, cette étape se passe sur TikTok Shop Partner Center.
        </Alert>
        <Stack gap="sm">
          {MOCK_SHOPS.map((s) => (
            <Card key={s.key} padding="md">
              <Group justify="space-between" wrap="nowrap">
                <div>
                  <Text fw={600}>{s.name}</Text>
                  <Text size="sm" c="dimmed">
                    {s.tagline}, {s.products.length} produits
                  </Text>
                </div>
                <Button component="a" href={`/api/tiktok/callback?code=mock.${s.key}.${nonce}&state=${encodeURIComponent(state ?? "")}`}>
                  Autoriser
                </Button>
              </Group>
            </Card>
          ))}
        </Stack>
        <Button variant="subtle" color="gray" component="a" href="/boutique">
          Annuler
        </Button>
      </Stack>
    </CenteredShell>
  );
}
