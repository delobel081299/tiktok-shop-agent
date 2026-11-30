"use client";

import { Alert, Anchor, Button, Group, Stack, Text, Title } from "@mantine/core";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { notifyError } from "@/components/notify";
import { authClient, authErrorMessage } from "@/lib/auth-client";

export function AcceptInvitation(p: { id: string; valid: boolean; orgName: string; inviter: string; role: string; wrongEmail: boolean; invitedEmail: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState<"accept" | "reject" | null>(null);
  if (!p.valid) {
    return (
      <Stack>
        <Title order={2}>Invitation indisponible</Title>
        <Text c="dimmed">Cette invitation a expiré, a déjà été utilisée ou a été annulée. Demandez à la personne qui vous a invité de vous en renvoyer une.</Text>
        <Anchor component={Link} href="/bienvenue">
          Continuer vers ShopAgent
        </Anchor>
      </Stack>
    );
  }
  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>Rejoindre {p.orgName}</Title>
        <Text c="dimmed" mt={4}>
          {p.inviter} vous invite avec le rôle « {p.role} ».
        </Text>
      </div>
      {p.wrongEmail && (
        <Alert color="brique" variant="light">
          Cette invitation a été envoyée à {p.invitedEmail}. Connectez-vous avec cette adresse pour l’accepter.
        </Alert>
      )}
      <Group grow>
        <Button
          variant="default"
          loading={loading === "reject"}
          onClick={async () => {
            setLoading("reject");
            const { error } = await authClient.organization.rejectInvitation({ invitationId: p.id });
            setLoading(null);
            if (error) return notifyError(authErrorMessage(error));
            router.push("/bienvenue");
          }}
        >
          Refuser
        </Button>
        <Button
          disabled={p.wrongEmail}
          loading={loading === "accept"}
          onClick={async () => {
            setLoading("accept");
            const { data, error } = await authClient.organization.acceptInvitation({ invitationId: p.id });
            if (error || !data) {
              setLoading(null);
              return notifyError(authErrorMessage(error));
            }
            await authClient.organization.setActive({ organizationId: data.invitation.organizationId });
            router.push("/tableau-de-bord");
            router.refresh();
          }}
        >
          Accepter
        </Button>
      </Group>
    </Stack>
  );
}
