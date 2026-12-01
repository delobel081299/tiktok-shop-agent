import { NextResponse, type NextRequest } from "next/server";
import { track } from "@/server/analytics";
import { getSession, isMember } from "@/server/auth/context";
import { verifyOAuthState } from "@/server/services/oauth-state";
import { completeShopConnection } from "@/server/services/shops";
import { toMessage } from "@/server/actions";
import { env } from "@/server/env";

/** OAuth redirect URI registered in TikTok Shop Partner Center: {APP_URL}/api/tiktok/callback */
export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const base = env().APP_URL;
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const fail = (msg: string) => NextResponse.redirect(`${base}/boutique?erreur=${encodeURIComponent(msg)}`);
  if (!code || !state) return fail("Autorisation annulée ou incomplète.");

  const session = await getSession();
  const s = verifyOAuthState(state);
  if (!session || !s || s.userId !== session.user.id || !(await isMember(session.user.id, s.orgId))) {
    return fail("Lien de connexion invalide. Recommencez depuis ShopAgent.");
  }
  try {
    const { orgId } = await completeShopConnection(state, code);
    await track("shop_connected", session.user.id, orgId, { provider: env().TIKTOK_CLIENT });
    return NextResponse.redirect(`${base}/boutique?connectee=1`);
  } catch (err) {
    return fail(toMessage(err));
  }
}
