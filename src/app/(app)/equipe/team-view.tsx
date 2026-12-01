"use client";

import { ActionIcon, Avatar, Badge, Button, Card, Group, Select, Stack, Text, TextInput, Title, Tooltip } from "@mantine/core";
import { schemaResolver, useForm } from "@mantine/form";
import { modals } from "@mantine/modals";
import { PaperPlaneTilt, Trash, X } from "@phosphor-icons/react";
import { DataTable } from "@/components/data-table";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { z } from "zod";
import { formatDate } from "@/components/format";
import { done } from "@/components/notify";
import { cancelInvitationAction, inviteMemberAction, removeMemberAction, updateMemberRoleAction } from "../_actions";

const ROLES = [
  { value: "owner", label: "Propriétaire" },
  { value: "admin", label: "Administrateur" },
  { value: "member", label: "Membre" },
];
const roleLabel = (r: string) => ROLES.find((x) => x.value === r)?.label ?? r;

const schema = z.object({ email: z.email("Adresse e-mail invalide"), role: z.enum(["admin", "member"]) });

interface Props {
  me: string;
  myRole: string;
  canInvite: boolean;
  members: { id: string; role: string; createdAt: string; userId: string; name: string; email: string; image: string | null }[];
  invitations: { id: string; email: string; role: string; expiresAt: string }[];
}

export function TeamView({ me, myRole, canInvite, members, invitations }: Props) {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const form = useForm({ mode: "uncontrolled", initialValues: { email: "", role: "member" as "admin" | "member" }, validate: schemaResolver(schema, { sync: true }) });
  const canManage = myRole === "owner" || myRole === "admin";

  return (
    <Stack gap="lg">
      {canInvite && (
        <Card>
          <Title order={2} size="h3" mb="md">
            Inviter quelqu’un
          </Title>
          <form
            onSubmit={form.onSubmit(async (v) => {
              setSending(true);
              const ok = done(await inviteMemberAction(v), `Invitation envoyée à ${v.email}`);
              setSending(false);
              if (ok) {
                form.reset();
                router.refresh();
              }
            })}
          >
            <Group align="flex-end" wrap="wrap">
              <TextInput label="E-mail" placeholder="prenom@agence.fr" style={{ flex: "1 1 260px" }} key={form.key("email")} {...form.getInputProps("email")} />
              <Select
                label="Rôle"
                data={ROLES.filter((r) => r.value !== "owner")}
                w={200}
                key={form.key("role")}
                {...form.getInputProps("role")}
              />
              <Button type="submit" loading={sending} leftSection={<PaperPlaneTilt size={16} />}>
                Envoyer l’invitation
              </Button>
            </Group>
          </form>
        </Card>
      )}

      <Card padding={0}>
        <Text fw={620} p="lg" pb="xs">
          Membres ({members.length})
        </Text>
        <DataTable
          records={members}
          noRecordsText={canInvite ? "Aucun membre pour l’instant : invitez une personne avec le formulaire ci-dessus" : "Aucun membre pour l’instant"}
          verticalSpacing="sm"
          columns={[
            {
              accessor: "name",
              title: "Personne",
              render: (m) => (
                <Group gap="sm" wrap="nowrap">
                  <Avatar src={m.image} radius="xl" size={34} color="sapin">
                    {m.name.slice(0, 1)}
                  </Avatar>
                  <div>
                    <Group gap={6}>
                      <Text size="sm" fw={560}>
                        {m.name}
                      </Text>
                      {m.userId === me && <Badge size="xs">Vous</Badge>}
                    </Group>
                    <Text size="xs" c="dimmed">
                      {m.email}
                    </Text>
                  </div>
                </Group>
              ),
            },
            {
              accessor: "role",
              title: "Rôle",
              width: 220,
              render: (m) =>
                canManage && m.userId !== me && (myRole === "owner" || m.role !== "owner") ? (
                  <Select
                    size="xs"
                    w={180}
                    data={myRole === "owner" ? ROLES : ROLES.filter((r) => r.value !== "owner")}
                    value={m.role}
                    onChange={async (role) => {
                      if (role && done(await updateMemberRoleAction({ memberId: m.id, role: role as "admin" | "member" | "owner" }), "Rôle mis à jour")) router.refresh();
                    }}
                  />
                ) : (
                  <Badge color={m.role === "owner" ? "sapin" : "gray"}>{roleLabel(m.role)}</Badge>
                ),
            },
            { accessor: "createdAt", title: "Depuis", render: (m) => formatDate(m.createdAt) },
            {
              accessor: "actions",
              title: "",
              textAlign: "right",
              render: (m) =>
                canManage && m.userId !== me && m.role !== "owner" ? (
                  <Tooltip label="Retirer de l’équipe">
                    <ActionIcon
                      color="brique"
                      aria-label="Retirer"
                      onClick={() =>
                        modals.openConfirmModal({
                          title: `Retirer ${m.name} ?`,
                          children: <Text size="sm">Cette personne perdra immédiatement l’accès à la marque.</Text>,
                          labels: { confirm: "Retirer", cancel: "Annuler" },
                          confirmProps: { color: "brique" },
                          onConfirm: async () => {
                            if (done(await removeMemberAction(m.id), "Membre retiré")) router.refresh();
                          },
                        })
                      }
                    >
                      <Trash size={16} />
                    </ActionIcon>
                  </Tooltip>
                ) : null,
            },
          ]}
        />
      </Card>

      {invitations.length > 0 && (
        <Card padding={0}>
          <Text fw={620} p="lg" pb="xs">
            Invitations en attente
          </Text>
          <DataTable
            records={invitations}
            noRecordsText="Aucune invitation en attente"
            columns={[
              { accessor: "email", title: "E-mail" },
              { accessor: "role", title: "Rôle", render: (i) => <Badge color="gray">{roleLabel(i.role)}</Badge> },
              { accessor: "expiresAt", title: "Expire le", render: (i) => formatDate(i.expiresAt) },
              {
                accessor: "actions",
                title: "",
                textAlign: "right",
                render: (i) =>
                  canInvite ? (
                    <Tooltip label="Annuler l’invitation">
                      <ActionIcon
                        aria-label="Annuler"
                        onClick={async () => {
                          if (done(await cancelInvitationAction(i.id), "Invitation annulée")) router.refresh();
                        }}
                      >
                        <X size={16} />
                      </ActionIcon>
                    </Tooltip>
                  ) : null,
              },
            ]}
          />
        </Card>
      )}
    </Stack>
  );
}
