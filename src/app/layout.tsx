import type { Metadata, Viewport } from "next";
import { ColorSchemeScript, mantineHtmlProps } from "@mantine/core";
import "@fontsource-variable/hanken-grotesk";
import "@mantine/core/styles.layer.css";
import "@mantine/dates/styles.layer.css";
import "@mantine/charts/styles.layer.css";
import "@mantine/notifications/styles.layer.css";
import "@mantine/spotlight/styles.layer.css";
import "mantine-datatable/styles.layer.css";
import "./styles/globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: { default: "ShopAgent, affiliation TikTok Shop", template: "%s – ShopAgent" },
  description: "L’agent IA qui gère l’affiliation TikTok Shop des marques françaises : découverte de créateurs, invitations, relances et suivi des ventes.",
  robots: { index: false },
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#12302a" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1d18" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" {...mantineHtmlProps}>
      <head>
        <ColorSchemeScript defaultColorScheme="auto" />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
