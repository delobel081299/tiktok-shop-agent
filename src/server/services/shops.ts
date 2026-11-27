import { desc, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { shopConnection } from "@/server/db/schema";
import { decryptSecret, encryptSecret } from "@/server/crypto";
import { logger } from "@/server/logger";
import { defaultProvider, getTikTokClient, type ShopCredentials, type TikTokShopClient } from "@/server/tiktok";
import { deleteMockShop } from "@/server/tiktok/mock/client";
import { enqueue } from "@/server/jobs";
import { createOAuthState, verifyOAuthState } from "./oauth-state";
import { assertCan, NotFoundError, orgWhere, UserError, type OrgContext, type OrgScope } from "./scope";

export type ShopConnection = typeof shopConnection.$inferSelect;

export async function getActiveShop(scope: OrgScope): Promise<ShopConnection | null> {
  const [row] = await db
    .select()
    .from(shopConnection)
    .where(orgWhere(shopConnection, scope, eq(shopConnection.status, "active")))
    .orderBy(desc(shopConnection.createdAt))
    .limit(1);
  return row ?? null;
}

export async function requireActiveShop(scope: OrgScope): Promise<ShopConnection> {
  const shop = await getActiveShop(scope);
  if (!shop) throw new UserError("Connectez d’abord votre boutique TikTok Shop.");
  return shop;
}

/** Start OAuth: returns the TikTok (or simulated) authorization URL. */
export function startShopConnection(ctx: OrgContext): string {
  assertCan(ctx, "shop", "connect");
  return getTikTokClient(defaultProvider()).getAuthorizationUrl(createOAuthState(ctx.orgId, ctx.userId));
}

/** OAuth callback: verifies state, exchanges the code, stores encrypted tokens, schedules a catalog sync. */
export async function completeShopConnection(state: string, code: string): Promise<{ orgId: string; shopId: string }> {
  const s = verifyOAuthState(state);
  if (!s) throw new UserError("Lien de connexion expiré ou invalide. Recommencez depuis ShopAgent.");
  const provider = code.startsWith("mock.") ? "mock" : defaultProvider();
  const client = getTikTokClient(provider);
  const { tokens, shops } = await client.exchangeAuthCode(code);
  const shop = shops.find((x) => x.region === "FR") ?? shops[0];
  if (!shop) throw new UserError("Aucune boutique TikTok Shop n’est associée à ce compte.");

  // One active shop per brand for now: previous connections are marked revoked.
  await db.update(shopConnection).set({ status: "revoked" }).where(orgWhere(shopConnection, { orgId: s.orgId }));
  const values = {
    organizationId: s.orgId,
    provider,
    externalShopId: shop.externalShopId,
    shopName: shop.name,
    region: shop.region,
    shopCipher: shop.cipher,
    accessTokenEnc: encryptSecret(tokens.accessToken),
    refreshTokenEnc: encryptSecret(tokens.refreshToken),
    accessTokenExpiresAt: tokens.accessTokenExpiresAt,
    refreshTokenExpiresAt: tokens.refreshTokenExpiresAt,
    status: "active" as const,
    lastError: null,
    connectedByUserId: s.userId,
  };
  const [row] = await db
    .insert(shopConnection)
    .values(values)
    .onConflictDoUpdate({ target: [shopConnection.organizationId, shopConnection.externalShopId], set: values })
    .returning({ id: shopConnection.id });
  await enqueue("sync-catalog", { orgId: s.orgId });
  return { orgId: s.orgId, shopId: row!.id };
}

/** Decrypted credentials, refreshing the access token when it expires within 10 minutes. */
export async function shopSession(scope: OrgScope, shop?: ShopConnection): Promise<{ shop: ShopConnection; creds: ShopCredentials; client: TikTokShopClient }> {
  const s = shop ?? (await requireActiveShop(scope));
  if (s.organizationId !== scope.orgId) throw new NotFoundError("Boutique");
  const client = getTikTokClient(s.provider);
  let accessToken = s.accessTokenEnc ? decryptSecret(s.accessTokenEnc) : null;
  if (s.refreshTokenEnc && s.accessTokenExpiresAt && s.accessTokenExpiresAt.getTime() < Date.now() + 10 * 60_000) {
    try {
      const t = await client.refreshTokens(decryptSecret(s.refreshTokenEnc));
      accessToken = t.accessToken;
      await db
        .update(shopConnection)
        .set({
          accessTokenEnc: encryptSecret(t.accessToken),
          refreshTokenEnc: encryptSecret(t.refreshToken),
          accessTokenExpiresAt: t.accessTokenExpiresAt,
          refreshTokenExpiresAt: t.refreshTokenExpiresAt,
        })
        .where(orgWhere(shopConnection, scope, eq(shopConnection.id, s.id)));
    } catch (err) {
      logger.error("TikTok token refresh failed", { shopId: s.id, err: String(err) });
      await db.update(shopConnection).set({ status: "expired", lastError: "Le renouvellement de l’accès a échoué. Reconnectez la boutique." }).where(eq(shopConnection.id, s.id));
      throw new UserError("L’accès à votre boutique a expiré. Reconnectez-la depuis la page Boutique.");
    }
  }
  return { shop: s, client, creds: { externalShopId: s.externalShopId, shopCipher: s.shopCipher, accessToken } };
}

export async function disconnectShop(ctx: OrgContext): Promise<void> {
  assertCan(ctx, "shop", "disconnect");
  const shops = await db.select().from(shopConnection).where(orgWhere(shopConnection, ctx));
  await db
    .update(shopConnection)
    .set({ status: "revoked", accessTokenEnc: null, refreshTokenEnc: null })
    .where(orgWhere(shopConnection, ctx));
  await deleteMockShop(shops.filter((s) => s.provider === "mock").map((s) => s.externalShopId));
}

export async function markShopSynced(scope: OrgScope, shopId: string) {
  await db.update(shopConnection).set({ lastSyncedAt: new Date(), lastError: null }).where(orgWhere(shopConnection, scope, eq(shopConnection.id, shopId)));
}
