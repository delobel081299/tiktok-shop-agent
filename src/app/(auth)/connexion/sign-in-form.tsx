"use client";

import { Anchor, Box, Button, Divider, Group, PasswordInput, Stack, Text, TextInput, Title } from "@mantine/core";
import { useForm, schemaResolver } from "@mantine/form";
import { Fingerprint } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { z } from "zod";
import { Logo } from "@/components/logo";
import { notifyError } from "@/components/notify";
import { SocialButtons } from "@/components/social-buttons";
import { authClient, authErrorMessage } from "@/lib/auth-client";

const schema = z.object({
  email: z.email("Adresse e-mail invalide"),
  password: z.string().min(1, "Saisissez votre mot de passe"),
});

export function SignInForm({ providers, redirectTo }: { providers: ("google" | "microsoft" | "apple")[]; redirectTo: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [passkeyLoading, setPasskeyLoading] = useState(false);
  const form = useForm({ mode: "uncontrolled", initialValues: { email: "", password: "" }, validate: schemaResolver(schema, { sync: true }) });

  async function submit(values: z.infer<typeof schema>) {
    setLoading(true);
    const { data, error } = await authClient.signIn.email({ email: values.email, password: values.password, callbackURL: redirectTo });
    setLoading(false);
    if (error) return notifyError(authErrorMessage(error));
    if (data && "twoFactorRedirect" in data && data.twoFactorRedirect) return router.push(`/connexion/2fa?redirect=${encodeURIComponent(redirectTo)}`);
    router.push(redirectTo);
    router.refresh();
  }

  async function passkey() {
    setPasskeyLoading(true);
    const res = await authClient.signIn.passkey();
    setPasskeyLoading(false);
    if (res?.error) return notifyError(authErrorMessage(res.error));
    router.push(redirectTo);
    router.refresh();
  }

  return (
    <Stack gap="lg">
      <Box hiddenFrom="md">
        <Logo />
      </Box>
      <div>
        <Title order={1}>Bon retour</Title>
        <Text c="dimmed" mt={4}>
          Connectez-vous pour piloter votre affiliation TikTok Shop.
        </Text>
      </div>
      <SocialButtons providers={providers} callbackURL={redirectTo} />
      {providers.length > 0 && <Divider label="ou avec votre e-mail" labelPosition="center" />}
      <form onSubmit={form.onSubmit(submit)}>
        <Stack gap="sm">
          <TextInput label="E-mail" type="email" autoComplete="email webauthn" size="md" key={form.key("email")} {...form.getInputProps("email")} />
          <PasswordInput label="Mot de passe" autoComplete="current-password webauthn" size="md" key={form.key("password")} {...form.getInputProps("password")} />
          <Group justify="flex-end">
            <Anchor component={Link} href="/mot-de-passe-oublie" size="sm">
              Mot de passe oublié ?
            </Anchor>
          </Group>
          <Button type="submit" size="md" loading={loading}>
            Se connecter
          </Button>
          <Button variant="light" size="md" leftSection={<Fingerprint size={18} weight="bold" />} loading={passkeyLoading} onClick={passkey}>
            Utiliser une clé d’accès
          </Button>
        </Stack>
      </form>
      <Text size="sm" c="dimmed" ta="center">
        Pas encore de compte ?{" "}
        <Anchor component={Link} href={`/inscription${redirectTo !== "/tableau-de-bord" ? `?redirect=${encodeURIComponent(redirectTo)}` : ""}`} fw={560}>
          Créer un compte
        </Anchor>
      </Text>
    </Stack>
  );
}
