"use client";

import { Alert, Box, Anchor, Button, Checkbox, Divider, PasswordInput, Stack, Text, TextInput, Title } from "@mantine/core";
import { useForm, schemaResolver } from "@mantine/form";
import { EnvelopeSimple } from "@phosphor-icons/react";
import Link from "next/link";
import { useState } from "react";
import { z } from "zod";
import { Logo } from "@/components/logo";
import { notifyError } from "@/components/notify";
import { SocialButtons } from "@/components/social-buttons";
import { authClient, authErrorMessage } from "@/lib/auth-client";

const schema = z.object({
  name: z.string().trim().min(2, "Indiquez votre nom"),
  email: z.email("Adresse e-mail invalide"),
  password: z
    .string()
    .min(10, "10 caractères minimum")
    .regex(/[A-Za-z]/, "Ajoutez au moins une lettre")
    .regex(/[0-9]/, "Ajoutez au moins un chiffre"),
  terms: z.literal(true, { error: "Vous devez accepter les conditions" }),
});

export function SignUpForm({ providers, redirectTo, devMailbox }: { providers: ("google" | "microsoft" | "apple")[]; redirectTo: string; devMailbox: boolean }) {
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm({
    mode: "uncontrolled",
    initialValues: { name: "", email: "", password: "", terms: false as boolean },
    validate: schemaResolver(schema, { sync: true }),
  });

  async function submit(values: typeof form.values) {
    setLoading(true);
    const { error } = await authClient.signUp.email({ name: values.name, email: values.email, password: values.password, callbackURL: redirectTo });
    setLoading(false);
    if (error) return notifyError(authErrorMessage(error));
    setSentTo(values.email);
  }

  if (sentTo) {
    return (
      <Stack gap="lg">
        <Box hiddenFrom="md">
        <Logo />
      </Box>
        <Title order={1}>Vérifiez votre boîte mail</Title>
        <Alert variant="light" color="sapin" icon={<EnvelopeSimple size={20} />}>
          Nous avons envoyé un lien de confirmation à <strong>{sentTo}</strong>. Cliquez dessus pour activer votre compte.
        </Alert>
        {devMailbox && (
          <Text size="sm" c="dimmed">
            Mode développement : les e-mails sont visibles dans la{" "}
            <Anchor href="/dev/emails" target="_blank">
              boîte de réception de dev
            </Anchor>
            .
          </Text>
        )}
        <Button
          variant="subtle"
          onClick={async () => {
            const { error } = await authClient.sendVerificationEmail({ email: sentTo, callbackURL: redirectTo });
            if (error) notifyError(authErrorMessage(error));
          }}
        >
          Renvoyer l’e-mail
        </Button>
      </Stack>
    );
  }

  return (
    <Stack gap="lg">
      <Box hiddenFrom="md">
        <Logo />
      </Box>
      <div>
        <Title order={1}>Créez votre compte</Title>
        <Text c="dimmed" mt={4}>
          14 jours d’essai, sans carte bancaire.
        </Text>
      </div>
      <SocialButtons providers={providers} callbackURL={redirectTo} />
      {providers.length > 0 && <Divider label="ou avec votre e-mail" labelPosition="center" />}
      <form onSubmit={form.onSubmit(submit)}>
        <Stack gap="sm">
          <TextInput label="Nom complet" autoComplete="name" size="md" key={form.key("name")} {...form.getInputProps("name")} />
          <TextInput label="E-mail professionnel" type="email" autoComplete="email" size="md" key={form.key("email")} {...form.getInputProps("email")} />
          <PasswordInput
            label="Mot de passe"
            description="10 caractères minimum, avec au moins une lettre et un chiffre"
            autoComplete="new-password"
            size="md"
            key={form.key("password")}
            {...form.getInputProps("password")}
          />
          <Checkbox
            mt={4}
            label={
              <>
                J’accepte les{" "}
                <Anchor href="/conditions" target="_blank" inherit>
                  conditions d’utilisation
                </Anchor>{" "}
                et la{" "}
                <Anchor href="/confidentialite" target="_blank" inherit>
                  politique de confidentialité
                </Anchor>
              </>
            }
            key={form.key("terms")}
            {...form.getInputProps("terms", { type: "checkbox" })}
          />
          <Button type="submit" size="md" loading={loading} mt="xs">
            Créer mon compte
          </Button>
        </Stack>
      </form>
      <Text size="sm" c="dimmed" ta="center">
        Déjà inscrit ?{" "}
        <Anchor component={Link} href="/connexion" fw={560}>
          Se connecter
        </Anchor>
      </Text>
    </Stack>
  );
}
