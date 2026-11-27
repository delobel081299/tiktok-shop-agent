"use client";

import { Button, Stack } from "@mantine/core";
import { AppleLogo, GoogleLogo, MicrosoftOutlookLogo } from "@phosphor-icons/react";
import { useState } from "react";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import { notifyError } from "./notify";

const LABELS = {
  google: { label: "Continuer avec Google", icon: GoogleLogo },
  microsoft: { label: "Continuer avec Microsoft", icon: MicrosoftOutlookLogo },
  apple: { label: "Continuer avec Apple", icon: AppleLogo },
} as const;

export function SocialButtons({ providers, callbackURL }: { providers: (keyof typeof LABELS)[]; callbackURL: string }) {
  const [loading, setLoading] = useState<string | null>(null);
  if (providers.length === 0) return null;
  return (
    <Stack gap="xs">
      {providers.map((p) => {
        const { label, icon: Icon } = LABELS[p];
        return (
          <Button
            key={p}
            variant="default"
            size="md"
            leftSection={<Icon size={18} weight="bold" />}
            loading={loading === p}
            onClick={async () => {
              setLoading(p);
              const { error } = await authClient.signIn.social({ provider: p, callbackURL, newUserCallbackURL: "/bienvenue" });
              if (error) {
                notifyError(authErrorMessage(error));
                setLoading(null);
              }
            }}
          >
            {label}
          </Button>
        );
      })}
    </Stack>
  );
}
