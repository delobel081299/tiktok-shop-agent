import type { ReactNode } from "react";
import { Body, Container, Head, Hr, Html, Preview, Section, Text } from "@react-email/components";

const colors = { ink: "#14121F", muted: "#6B6880", accent: "#E5484D", bg: "#F6F5F2", card: "#FFFFFF" };

export function EmailLayout({ preview, children }: { preview: string; children: ReactNode }) {
  return (
    <Html lang="fr">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: colors.bg, fontFamily: "Inter, Helvetica, Arial, sans-serif", margin: 0, padding: "32px 0" }}>
        <Container style={{ backgroundColor: colors.card, borderRadius: 14, padding: "32px 36px", maxWidth: 560 }}>
          <Text style={{ fontSize: 18, fontWeight: 700, color: colors.ink, margin: "0 0 24px" }}>
            Shop<span style={{ color: colors.accent }}>Agent</span>
          </Text>
          <Section>{children}</Section>
          <Hr style={{ borderColor: "#ECEAF2", margin: "28px 0 16px" }} />
          <Text style={{ fontSize: 12, color: colors.muted, margin: 0 }}>
            ShopAgent — l’agent d’affiliation TikTok Shop des marques françaises. Vous recevez cet e-mail car une action a été
            effectuée sur votre compte.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export const emailStyles = {
  h1: { fontSize: 22, fontWeight: 700, color: colors.ink, margin: "0 0 12px" },
  p: { fontSize: 15, lineHeight: "24px", color: colors.ink, margin: "0 0 16px" },
  muted: { fontSize: 13, lineHeight: "20px", color: colors.muted, margin: "0 0 12px" },
  button: {
    backgroundColor: colors.ink,
    color: "#FFFFFF",
    borderRadius: 10,
    fontSize: 15,
    fontWeight: 600,
    padding: "12px 20px",
    textDecoration: "none",
    display: "inline-block",
  },
  colors,
};
