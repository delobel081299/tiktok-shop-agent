"use client";

import { Button, Card, Divider, Group, Stack, Text, TextInput, Title } from "@mantine/core";
import { useForm, schemaResolver } from "@mantine/form";
import { ArrowRight, EnvelopeOpen } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { z } from "zod";
import { notifyError } from "@/components/notify";
import { authClient, authErrorMessage } from "@/lib/auth-client";

const schema = z.object({ name: z.string().trim().min(2, "Le nom de la marque est requis").max(60) });

function slugify(name: string) {
  const base = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `${base || "marque"}-${Math.random().toString(36).slice(2, 7)}`;
}

export function CreateBrandForm({
  firstName,
  invitations,
  isAdditional,
}: {
  firstName: string;
  invitations: { id: string; orgName: string; role: string }[];
  isAdditional: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const form = useForm({ mode: "uncontrolled", initialValues: { name: "" }, validate: schemaResolver(schema, { sync: true }) });

  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>{isAdditional ? "Nouvelle marque" : `Bienvenue ${firstName} 👋`}</Title>
        <Text c="dimmed" size="sm" mt={4}>
          {isAdditional ? "Chaque marque a sa boutique, son équipe et ses données, totalement séparées." : "Commençons par créer votre marque. Vous pourrez inviter votre équipe ou votre agence ensuite."}
        </Text>
      </div>

      {invitations.length > 0 && (
        <Stack gap="xs">
          {invitations.map((i) => (
            <Card key={i.id} padding="sm" withBorder>
              <Group justify="space-between" wrap="nowrap">
                <Group gap="sm" wrap="nowrap">
                  <EnvelopeOpen size={20} />
                  <Text size="sm">
                    Invitation à rejoindre <strong>{i.orgName}</strong>
                  </Text>
                </Group>
                <Button size="xs" component={Link} href={`/invitation/${i.id}`}>
                  Voir
                </Button>
              </Group>
            </Card>
          ))}
          <Divider label="ou créez votre propre marque" labelPosition="center" my="xs" />
        </Stack>
      )}

      <form
        onSubmit={form.onSubmit(async ({ name }) => {
          setLoading(true);
          const { data, error } = await authClient.organization.create({ name, slug: slugify(name) });
          if (error || !data) {
            setLoading(false);
            return notifyError(authErrorMessage(error));
          }
          await authClient.organization.setActive({ organizationId: data.id });
          router.push("/boutique?bienvenue=1");
          router.refresh();
        })}
      >
        <Stack gap="md">
          <TextInput label="Nom de la marque" placeholder="Maison Lumière" size="md" autoFocus key={form.key("name")} {...form.getInputProps("name")} />
          <Button type="submit" size="md" loading={loading} rightSection={<ArrowRight size={16} />}>
            Créer la marque
          </Button>
        </Stack>
      </form>
    </Stack>
  );
}
