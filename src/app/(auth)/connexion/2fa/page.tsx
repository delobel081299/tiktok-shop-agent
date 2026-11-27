"use client";

import { Anchor, Box, Button, Checkbox, PinInput, Stack, Text, TextInput, Title } from "@mantine/core";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Logo } from "@/components/logo";
import { notifyError } from "@/components/notify";
import { authClient, authErrorMessage } from "@/lib/auth-client";

function TwoFactor() {
  const router = useRouter();
  const params = useSearchParams();
  const redirectTo = params.get("redirect")?.startsWith("/") ? params.get("redirect")! : "/tableau-de-bord";
  const [mode, setMode] = useState<"totp" | "backup">("totp");
  const [code, setCode] = useState("");
  const [trust, setTrust] = useState(true);
  const [loading, setLoading] = useState(false);

  async function verify(value = code) {
    setLoading(true);
    const { error } =
      mode === "totp"
        ? await authClient.twoFactor.verifyTotp({ code: value, trustDevice: trust })
        : await authClient.twoFactor.verifyBackupCode({ code: value.trim(), trustDevice: trust });
    setLoading(false);
    if (error) return notifyError(authErrorMessage(error));
    router.push(redirectTo);
    router.refresh();
  }

  return (
    <Stack gap="lg">
      <Box hiddenFrom="md">
        <Logo />
      </Box>
      <div>
        <Title order={1}>Vérification en deux étapes</Title>
        <Text c="dimmed" mt={4}>
          {mode === "totp" ? "Saisissez le code à 6 chiffres de votre application d’authentification." : "Saisissez l’un de vos codes de secours."}
        </Text>
      </div>
      {mode === "totp" ? (
        <PinInput
          length={6}
          type="number"
          oneTimeCode
          autoFocus
          size="lg"
          value={code}
          onChange={setCode}
          onComplete={(v) => void verify(v)}
          aria-label="Code de vérification"
        />
      ) : (
        <TextInput size="md" label="Code de secours" value={code} onChange={(e) => setCode(e.currentTarget.value)} autoFocus />
      )}
      <Checkbox label="Faire confiance à cet appareil pendant 30 jours" checked={trust} onChange={(e) => setTrust(e.currentTarget.checked)} />
      <Button size="md" loading={loading} onClick={() => void verify()} disabled={code.length < 6}>
        Vérifier
      </Button>
      <Anchor
        component="button"
        size="sm"
        ta="center"
        onClick={() => {
          setMode(mode === "totp" ? "backup" : "totp");
          setCode("");
        }}
      >
        {mode === "totp" ? "Utiliser un code de secours" : "Utiliser l’application d’authentification"}
      </Anchor>
    </Stack>
  );
}

export default function TwoFactorPage() {
  return (
    <Suspense>
      <TwoFactor />
    </Suspense>
  );
}
