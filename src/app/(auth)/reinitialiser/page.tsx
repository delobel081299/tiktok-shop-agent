"use client";

import { Alert, Box, Anchor, Button, PasswordInput, Stack, Text, Title } from "@mantine/core";
import { useForm, schemaResolver } from "@mantine/form";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { z } from "zod";
import { Logo } from "@/components/logo";
import { notifyError, notifySuccess } from "@/components/notify";
import { authClient, authErrorMessage } from "@/lib/auth-client";

const schema = z
  .object({
    password: z.string().min(10, "10 caractères minimum").regex(/[0-9]/, "Ajoutez au moins un chiffre"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Les mots de passe ne correspondent pas" });

function ResetForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token");
  const [loading, setLoading] = useState(false);
  const form = useForm({ mode: "uncontrolled", initialValues: { password: "", confirm: "" }, validate: schemaResolver(schema, { sync: true }) });

  if (!token || params.get("error")) {
    return (
      <Alert color="brique" variant="light">
        Ce lien est invalide ou a expiré.{" "}
        <Anchor component={Link} href="/mot-de-passe-oublie">
          Faire une nouvelle demande
        </Anchor>
      </Alert>
    );
  }
  return (
    <form
      onSubmit={form.onSubmit(async ({ password }) => {
        setLoading(true);
        const { error } = await authClient.resetPassword({ newPassword: password, token });
        setLoading(false);
        if (error) return notifyError(authErrorMessage(error));
        notifySuccess("Mot de passe mis à jour. Vous pouvez vous connecter.");
        router.push("/connexion");
      })}
    >
      <Stack gap="sm">
        <PasswordInput label="Nouveau mot de passe" size="md" autoComplete="new-password" key={form.key("password")} {...form.getInputProps("password")} />
        <PasswordInput label="Confirmation" size="md" autoComplete="new-password" key={form.key("confirm")} {...form.getInputProps("confirm")} />
        <Button type="submit" size="md" loading={loading}>
          Mettre à jour
        </Button>
      </Stack>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <Stack gap="lg">
      <Box hiddenFrom="md">
        <Logo />
      </Box>
      <div>
        <Title order={1}>Nouveau mot de passe</Title>
        <Text c="dimmed" mt={4}>
          Choisissez un mot de passe que vous n’utilisez nulle part ailleurs.
        </Text>
      </div>
      <Suspense>
        <ResetForm />
      </Suspense>
    </Stack>
  );
}
