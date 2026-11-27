import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { enabledSocialProviders } from "@/server/auth/auth";
import { getSession } from "@/server/auth/context";
import { env } from "@/server/env";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Créer un compte" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ redirect?: string }> }) {
  const sp = await searchParams;
  const redirectTo = sp.redirect?.startsWith("/") ? sp.redirect : "/bienvenue";
  if (await getSession()) redirect(redirectTo);
  return <SignUpForm providers={enabledSocialProviders()} redirectTo={redirectTo} devMailbox={!env().RESEND_API_KEY && env().NODE_ENV !== "production"} />;
}
