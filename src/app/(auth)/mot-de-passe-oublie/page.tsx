"use client";

import { Alert, Box, Anchor, Button, Stack, Text, TextInput, Title } from "@mantine/core";
import { useForm, schemaResolver } from "@mantine/form";
import Link from "next/link";
import { useState } from "react";
import { z } from "zod";
import { Logo } from "@/components/logo";
import { notifyError } from "@/components/notify";
import { authClient, authErrorMessage } from "@/lib/auth-client";

const schema = z.object({ email: z.email("Adresse e-mail invalide") });

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const form = useForm({ mode: "uncontrolled", initialValues: { email: "" }, validate: schemaResolver(schema, { sync: true }) });

  return (
    <Stack gap="lg">
      <Box hiddenFrom="md">
        <Logo />
      </Box>
      <div>
        <Title order={1}>Mot de passe oublié</Title>
        <Text c="dimmed" mt={4}>
          Indiquez votre e-mail, nous vous envoyons un lien de réinitialisation.
        </Text>
      </div>
      {sent ? (
        <Alert color="sapin" variant="light">
          Si un compte existe pour cette adresse, un e-mail vient de partir. Le lien est valable une heure.
        </Alert>
      ) : (
        <form
          onSubmit={form.onSubmit(async ({ email }) => {
            setLoading(true);
            const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reinitialiser" });
            setLoading(false);
            if (error) return notifyError(authErrorMessage(error));
            setSent(true);
          })}
        >
          <Stack gap="sm">
            <TextInput label="E-mail" type="email" size="md" key={form.key("email")} {...form.getInputProps("email")} />
            <Button type="submit" size="md" loading={loading}>
              Envoyer le lien
            </Button>
          </Stack>
        </form>
      )}
      <Anchor component={Link} href="/connexion" size="sm" ta="center">
        Retour à la connexion
      </Anchor>
    </Stack>
  );
}
