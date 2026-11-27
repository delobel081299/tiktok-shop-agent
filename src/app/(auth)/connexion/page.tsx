import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { enabledSocialProviders } from "@/server/auth/auth";
import { getSession } from "@/server/auth/context";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Connexion" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ redirect?: string; verified?: string }> }) {
  const sp = await searchParams;
  const redirectTo = sp.redirect?.startsWith("/") ? sp.redirect : "/tableau-de-bord";
  if (await getSession()) redirect(redirectTo);
  return <SignInForm providers={enabledSocialProviders()} redirectTo={redirectTo} />;
}
