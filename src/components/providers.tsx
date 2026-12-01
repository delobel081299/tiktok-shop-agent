"use client";

import { useEffect } from "react";
import { MantineProvider } from "@mantine/core";
import { DatesProvider } from "@mantine/dates";
import { ModalsProvider } from "@mantine/modals";
import { Notifications } from "@mantine/notifications";
import dayjs from "dayjs";
import "dayjs/locale/fr.js";
import posthog from "posthog-js";
import { CookieConsent } from "@/components/cookie-consent";
import { CONSENT_EVENT, readConsent, type ConsentChoice } from "@/lib/consent";
import { cssVariablesResolver, theme } from "@/theme";

dayjs.locale("fr");

/** PostHog starts only after the visitor accepts analytics cookies (CNIL), and stops if they withdraw. */
function Analytics() {
  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    if (!key) return;
    const apply = (choice: ConsentChoice | null) => {
      if (choice !== "accepted") {
        if (posthog.__loaded) posthog.opt_out_capturing();
        return;
      }
      if (posthog.__loaded) return posthog.opt_in_capturing();
      posthog.init(key, {
        api_host: "/ingest", // reverse-proxied to eu.i.posthog.com (EU region), see next.config.ts
        ui_host: "https://eu.posthog.com",
        person_profiles: "identified_only",
        capture_pageview: "history_change",
        respect_dnt: true,
      });
    };
    apply(readConsent());
    const onChange = (e: Event) => apply((e as CustomEvent<ConsentChoice>).detail);
    window.addEventListener(CONSENT_EVENT, onChange);
    return () => window.removeEventListener(CONSENT_EVENT, onChange);
  }, []);
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver} defaultColorScheme="auto">
      <DatesProvider settings={{ locale: "fr", firstDayOfWeek: 1 }}>
        <ModalsProvider labels={{ confirm: "Confirmer", cancel: "Annuler" }}>
          <Notifications position="top-right" limit={4} />
          <Analytics />
          {children}
          <CookieConsent />
        </ModalsProvider>
      </DatesProvider>
    </MantineProvider>
  );
}
