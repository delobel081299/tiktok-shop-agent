"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Anchor, Button, Group, Text } from "@mantine/core";
import { analyticsConfigured, CONSENT_OPEN_EVENT, openConsentSettings, readConsent, writeConsent } from "@/lib/consent";
import classes from "./cookie-consent.module.css";

/** Bottom banner asking for analytics consent. Shown only when analytics exist and no recent choice is stored. */
export function CookieConsent() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!analyticsConfigured()) return;
    if (!readConsent()) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener(CONSENT_OPEN_EVENT, reopen);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, reopen);
  }, []);

  if (!open) return null;
  const choose = (choice: "accepted" | "refused") => {
    writeConsent(choice);
    setOpen(false);
  };

  return (
    <section className={classes.banner} role="region" aria-label="Cookies">
      <Text size="sm" className={classes.text}>
        ShopAgent utilise des cookies nécessaires à la connexion. Avec votre accord, nous mesurons aussi l’usage de
        l’application (PostHog, hébergé dans l’UE) pour l’améliorer.{" "}
        <Anchor component={Link} href="/confidentialite#cookies" size="sm">
          En savoir plus
        </Anchor>
      </Text>
      <Group gap="xs" wrap="nowrap" className={classes.actions}>
        <Button variant="default" onClick={() => choose("refused")}>
          Refuser
        </Button>
        <Button variant="default" onClick={() => choose("accepted")}>
          Accepter
        </Button>
      </Group>
    </section>
  );
}

/** « Gérer les cookies »: reopens the banner. Hidden when there is nothing to consent to. */
export function CookieSettingsButton({ className }: { className?: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => setShow(analyticsConfigured()), []);
  if (!show) return null;
  return (
    <button type="button" className={className} onClick={openConsentSettings}>
      Gérer les cookies
    </button>
  );
}
