import { notFound } from "next/navigation";
import { Badge, Card, Container, Group, Stack, Text, Title } from "@mantine/core";
import { devMailbox } from "@/server/email/send";
import { env } from "@/server/env";

export const dynamic = "force-dynamic";

/** Local-only inbox for e-mails sent without RESEND_API_KEY. */
export default function DevEmailsPage() {
  if (env().NODE_ENV === "production") notFound();
  const mails = devMailbox();
  return (
    <Container size="md" py="xl">
      <Stack>
        <Title order={1}>Boîte de réception (dev)</Title>
        <Text c="dimmed" size="sm">
          Sans clé Resend, les e-mails sont conservés ici en mémoire (50 derniers). Rechargez la page après une action.
        </Text>
        {mails.length === 0 && <Text>Aucun e-mail pour l’instant.</Text>}
        {mails.map((m) => (
          <Card key={m.id}>
            <Group justify="space-between" mb="xs">
              <div>
                <Text fw={600}>{m.subject}</Text>
                <Text size="xs" c="dimmed">
                  À : {m.to.join(", ")}, le {new Date(m.sentAt).toLocaleString("fr-FR")}
                </Text>
              </div>
              <Badge>{m.tag}</Badge>
            </Group>
            <iframe title={m.subject} srcDoc={m.html} style={{ width: "100%", height: 520, border: "1px solid var(--app-border)", borderRadius: 10, background: "#fff" }} />
          </Card>
        ))}
      </Stack>
    </Container>
  );
}
