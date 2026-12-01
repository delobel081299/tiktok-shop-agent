import { track } from "@/server/analytics";
import "server-only";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { organization, twoFactor } from "better-auth/plugins";
import { passkey } from "@better-auth/passkey";
import { createElement } from "react";
import { asc, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import * as schema from "@/server/db/schema";
import { env } from "@/server/env";
import { sendEmail } from "@/server/email/send";
import { ActionEmail } from "@/server/email/templates/action-email";
import { ac, roles } from "./permissions";

function socialProviders(): BetterAuthOptions["socialProviders"] {
  const e = env();
  const providers: NonNullable<BetterAuthOptions["socialProviders"]> = {};
  if (e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET) {
    providers.google = { clientId: e.GOOGLE_CLIENT_ID, clientSecret: e.GOOGLE_CLIENT_SECRET, prompt: "select_account" };
  }
  if (e.MICROSOFT_CLIENT_ID && e.MICROSOFT_CLIENT_SECRET) {
    providers.microsoft = {
      clientId: e.MICROSOFT_CLIENT_ID,
      clientSecret: e.MICROSOFT_CLIENT_SECRET,
      tenantId: e.MICROSOFT_TENANT_ID,
      prompt: "select_account",
    };
  }
  if (e.APPLE_CLIENT_ID && e.APPLE_CLIENT_SECRET) {
    providers.apple = {
      clientId: e.APPLE_CLIENT_ID,
      clientSecret: e.APPLE_CLIENT_SECRET,
      appBundleIdentifier: e.APPLE_APP_BUNDLE_IDENTIFIER,
    };
  }
  return providers;
}

export function enabledSocialProviders() {
  return Object.keys(socialProviders() ?? {}) as ("google" | "microsoft" | "apple")[];
}

const appUrl = () => env().BETTER_AUTH_URL ?? env().APP_URL;

export const auth = betterAuth({
  appName: "ShopAgent",
  baseURL: appUrl(),
  // Real secret required at runtime in production. During `next build` (no env on Railway/Docker builds)
  // and in development a placeholder is used; it never signs anything in production.
  secret:
    env().BETTER_AUTH_SECRET ??
    (env().NODE_ENV !== "production" || process.env.NEXT_PHASE === "phase-production-build" ? "dev-only-insecure-secret-change-me-please" : undefined),
  trustedOrigins: [appUrl(), "https://appleid.apple.com"],
  database: drizzleAdapter(db, { provider: "pg", schema }),
  advanced: { database: { generateId: () => crypto.randomUUID() } },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 10,
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        tag: "reset-password",
        subject: "Réinitialisez votre mot de passe ShopAgent",
        react: createElement(ActionEmail, {
          preview: "Réinitialisation de votre mot de passe",
          title: "Réinitialiser votre mot de passe",
          intro: "Vous avez demandé à réinitialiser votre mot de passe. Ce lien est valable une heure.",
          actionLabel: "Choisir un nouveau mot de passe",
          actionUrl: url,
          footnote: "Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail : votre mot de passe reste inchangé.",
        }),
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60 * 24,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        tag: "verify-email",
        subject: "Confirmez votre adresse e-mail",
        react: createElement(ActionEmail, {
          preview: "Plus qu’une étape pour activer votre compte ShopAgent",
          title: "Bienvenue sur ShopAgent",
          intro: `Bonjour ${user.name}, confirmez votre adresse e-mail pour activer votre compte.`,
          actionLabel: "Confirmer mon adresse",
          actionUrl: url,
        }),
      });
    },
  },
  socialProviders: socialProviders(),
  account: {
    accountLinking: { enabled: true, trustedProviders: ["google", "microsoft", "apple"] },
  },
  user: {
    deleteUser: { enabled: true },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
    cookieCache: { enabled: true, maxAge: 60 * 5 },
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 5 },
      "/request-password-reset": { window: 15 * 60, max: 3 },
      "/reset-password": { window: 15 * 60, max: 5 },
      "/send-verification-email": { window: 15 * 60, max: 3 },
      "/two-factor/verify-totp": { window: 60, max: 5 },
      "/two-factor/verify-backup-code": { window: 60, max: 5 },
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await track("signed_up", user.id, null);
        },
      },
    },
    session: {
      create: {
        // Activate the user's first organization on sign-in so the app has a tenant context.
        before: async (session) => {
          const [m] = await db
            .select({ organizationId: schema.member.organizationId })
            .from(schema.member)
            .where(eq(schema.member.userId, session.userId))
            .orderBy(asc(schema.member.createdAt))
            .limit(1);
          return { data: { ...session, activeOrganizationId: m?.organizationId ?? null } };
        },
      },
    },
  },
  plugins: [
    twoFactor({ issuer: "ShopAgent", backupCodeOptions: { amount: 10, length: 10 } }),
    passkey({ rpID: env().PASSKEY_RP_ID, rpName: env().PASSKEY_RP_NAME, origin: appUrl() }),
    organization({
      ac,
      roles,
      creatorRole: "owner",
      membershipLimit: 50,
      organizationHooks: {
        afterCreateOrganization: async ({ organization, user }) => {
          await track("brand_created", user.id, organization.id);
        },
      },
      invitationExpiresIn: 60 * 60 * 24 * 7,
      sendInvitationEmail: async (data) => {
        const url = `${appUrl()}/invitation/${data.id}`;
        await sendEmail({
          to: data.email,
          tag: "invitation",
          subject: `${data.inviter.user.name} vous invite à rejoindre ${data.organization.name} sur ShopAgent`,
          react: createElement(ActionEmail, {
            preview: `Rejoignez ${data.organization.name} sur ShopAgent`,
            title: `Rejoignez ${data.organization.name}`,
            intro: `${data.inviter.user.name} vous invite à gérer l’affiliation TikTok Shop de ${data.organization.name} avec le rôle « ${roleLabel(data.role)} ».`,
            actionLabel: "Accepter l’invitation",
            actionUrl: url,
            footnote: "Cette invitation expire dans 7 jours.",
          }),
        });
      },
    }),
    nextCookies(),
  ],
});

export function roleLabel(role: string) {
  return role === "owner" ? "Propriétaire" : role === "admin" ? "Administrateur" : "Membre";
}

export type Session = typeof auth.$Infer.Session;
