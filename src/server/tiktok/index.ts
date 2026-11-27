import { env } from "@/server/env";
import { MockTikTokShopClient } from "./mock/client";
import { PartnerApiTikTokShopClient } from "./partner/client";
import type { TikTokProvider, TikTokShopClient } from "./types";

export * from "./types";

const clients: Partial<Record<TikTokProvider, TikTokShopClient>> = {};

/** Client for an existing connection (its provider is stored on the shop connection row). */
export function getTikTokClient(provider: TikTokProvider = env().TIKTOK_CLIENT): TikTokShopClient {
  clients[provider] ??= provider === "partner" ? new PartnerApiTikTokShopClient() : new MockTikTokShopClient();
  return clients[provider]!;
}

/** Provider used for new connections. */
export const defaultProvider = (): TikTokProvider => env().TIKTOK_CLIENT;
