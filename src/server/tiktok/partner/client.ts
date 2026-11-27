import { env } from "@/server/env";
import { logger } from "@/server/logger";
import { acquireToken } from "../rate-limiter";
import type {
  AffiliateOrderDTO,
  CollaborationProgress,
  CreatorSearchFilters,
  OAuthTokens,
  Page,
  ShopCredentials,
  TargetCollaborationInput,
  TargetCollaborationResult,
  TikTokCreator,
  TikTokProduct,
  TikTokShopClient,
  TikTokShopInfo,
} from "../types";
import { TikTokApiError, UnsupportedCapabilityError } from "../types";
import { signRequest } from "./signing";

/**
 * TikTok Shop Partner Center Open API client (ISV app).
 *
 * Status: STRUCTURE ONLY. Paths come from the public Partner Center doc index and the open-source
 * EcomPHP/tiktokshop-php SDK; request/response field names are best guesses. Everything marked
 * TODO(api-access) must be verified once the app is approved and the Affiliate Seller scopes are granted
 * for the France / EU market.
 */

type Json = Record<string, unknown>;

interface TikTokEnvelope<T> {
  code: number;
  message: string;
  request_id?: string;
  data?: T;
}

// Error codes treated as retryable. TODO(api-access): confirm the exact rate-limit / transient codes.
const RETRYABLE_CODES = new Set([36009004, 36009008, 105005]);
const MAX_ATTEMPTS = 5;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class PartnerApiTikTokShopClient implements TikTokShopClient {
  readonly provider = "partner" as const;
  // TODO(api-access): confirm IM (202412 conversations), sample application and content endpoints are open in FR.
  readonly capabilities = { messaging: true, sampleTracking: true, contentTracking: false };

  private get appKey() {
    const k = env().TIKTOK_APP_KEY;
    if (!k) throw new Error("TIKTOK_APP_KEY is not configured");
    return k;
  }

  private get appSecret() {
    const s = env().TIKTOK_APP_SECRET;
    if (!s) throw new Error("TIKTOK_APP_SECRET is not configured");
    return s;
  }

  // ─── OAuth ────────────────────────────────────────────────────────────────

  getAuthorizationUrl(state: string): string {
    // Service-based authorization (global host). TODO(api-access): confirm EU sellers use services.tiktokshop.com.
    const serviceId = env().TIKTOK_SERVICE_ID;
    if (!serviceId) throw new Error("TIKTOK_SERVICE_ID is not configured");
    return `${env().TIKTOK_AUTH_BASE_URL}/open/authorize?service_id=${encodeURIComponent(serviceId)}&state=${encodeURIComponent(state)}`;
  }

  async exchangeAuthCode(code: string): Promise<{ tokens: OAuthTokens; shops: TikTokShopInfo[] }> {
    const url = new URL(`${env().TIKTOK_TOKEN_BASE_URL}/api/v2/token/get`);
    url.search = new URLSearchParams({ app_key: this.appKey, app_secret: this.appSecret, auth_code: code, grant_type: "authorized_code" }).toString();
    const tokens = toTokens(await this.fetchAuth(url));
    const shops = await this.request<{ shops?: { id: string; name: string; region: string; cipher: string }[] }>({
      method: "GET",
      path: "/authorization/202309/shops",
      creds: { externalShopId: "", shopCipher: null, accessToken: tokens.accessToken },
      withShopCipher: false,
    });
    return {
      tokens,
      shops: (shops.shops ?? []).map((s) => ({ externalShopId: s.id, name: s.name, region: s.region, cipher: s.cipher })),
    };
  }

  async refreshTokens(refreshToken: string): Promise<OAuthTokens> {
    const url = new URL(`${env().TIKTOK_TOKEN_BASE_URL}/api/v2/token/refresh`);
    url.search = new URLSearchParams({ app_key: this.appKey, app_secret: this.appSecret, refresh_token: refreshToken, grant_type: "refresh_token" }).toString();
    return toTokens(await this.fetchAuth(url));
  }

  // ─── Catalog ──────────────────────────────────────────────────────────────

  async listProducts(creds: ShopCredentials, opts?: { cursor?: string | null; pageSize?: number }): Promise<Page<TikTokProduct>> {
    const data = await this.request<{ products?: Json[]; next_page_token?: string; total_count?: number }>({
      method: "POST",
      path: "/product/202309/products/search", // TODO(api-access): a newer version (202502) may exist
      creds,
      query: { page_size: String(opts?.pageSize ?? 50), ...(opts?.cursor ? { page_token: opts.cursor } : {}) },
      body: { status: "ACTIVATE" },
    });
    return {
      items: (data.products ?? []).map(mapProduct),
      nextCursor: data.next_page_token || null,
      total: data.total_count,
    };
  }

  // ─── Creator discovery ────────────────────────────────────────────────────

  async searchCreators(creds: ShopCredentials, f: CreatorSearchFilters): Promise<Page<TikTokCreator>> {
    // TODO(api-access): filter names (category ids, GMV ranges, follower ranges, audience) for marketplace creators search.
    const data = await this.request<{ creators?: Json[]; next_page_token?: string }>({
      method: "POST",
      path: "/affiliate_seller/202406/marketplace_creators/search",
      creds,
      query: { page_size: String(Math.min(f.pageSize ?? 20, 20)), ...(f.cursor ? { page_token: f.cursor } : {}) },
      body: {
        keyword: f.keywords,
        category_ids: f.categories, // TODO(api-access): map French labels to TikTok category ids
        follower_count_range: f.minFollowers || f.maxFollowers ? { min: f.minFollowers, max: f.maxFollowers } : undefined,
        gmv_range: f.minGmvCents || f.maxGmvCents ? { min: f.minGmvCents, max: f.maxGmvCents } : undefined,
      },
    });
    return { items: (data.creators ?? []).map(mapCreator), nextCursor: data.next_page_token || null };
  }

  async getCreator(creds: ShopCredentials, creatorExternalId: string): Promise<TikTokCreator | null> {
    try {
      const data = await this.request<{ creator?: Json }>({
        method: "GET",
        path: `/affiliate_seller/202406/marketplace_creators/${encodeURIComponent(creatorExternalId)}`,
        creds,
      });
      return data.creator ? mapCreator(data.creator) : null;
    } catch (e) {
      if (e instanceof TikTokApiError && e.status === 404) return null;
      throw e;
    }
  }

  // ─── Target collaborations ────────────────────────────────────────────────

  async createTargetCollaboration(creds: ShopCredentials, input: TargetCollaborationInput): Promise<TargetCollaborationResult> {
    // TODO(api-access): body shape, per-creator message support, max creators per call, sample settings (Nov 2026 changelog).
    const data = await this.request<{ target_collaboration_id?: string; conflict_creators?: { creator_user_id: string; reason?: string }[] }>({
      method: "POST",
      path: "/affiliate_seller/202405/target_collaborations",
      creds,
      body: {
        name: input.name,
        message: input.message,
        end_time: input.endsAt ? Math.floor(input.endsAt.getTime() / 1000) : undefined,
        products: input.products.map((p) => ({ product_id: p.externalProductId, target_commission_rate: p.commissionBps })),
        creator_user_ids: input.creatorExternalIds,
        free_sample_rule: { has_free_sample: input.offerFreeSample },
      },
    });
    const conflicts = new Map((data.conflict_creators ?? []).map((c) => [c.creator_user_id, c.reason ?? "Conflit"]));
    const id = data.target_collaboration_id ?? "";
    return {
      externalCollaborationId: id,
      invitations: input.creatorExternalIds
        .filter((c) => !conflicts.has(c))
        .map((c) => ({ creatorExternalId: c, externalInvitationId: `${id}:${c}` })),
      rejected: [...conflicts].map(([creatorExternalId, reason]) => ({ creatorExternalId, reason })),
    };
  }

  async getCollaborationProgress(creds: ShopCredentials, externalCollaborationId: string): Promise<CollaborationProgress[]> {
    // TODO(api-access): "Query Creator Promotion Details in Target Collaboration" — exact path/version unknown.
    const data = await this.request<{ target_collaboration?: { creators?: Json[] } }>({
      method: "GET",
      path: `/affiliate_seller/202409/target_collaborations/${encodeURIComponent(externalCollaborationId)}`,
      creds,
    });
    return (data.target_collaboration?.creators ?? []).map((c) => ({
      creatorExternalId: String(c.creator_user_id ?? c.id),
      status: mapInvitationStatus(String(c.status ?? "")),
      respondedAt: tsToDate(c.update_time),
      sampleShippedAt: null, // TODO(api-access): /affiliate_seller/202409/sample_applications/search
      videoPostedAt: null, // TODO(api-access): creator content for the collaboration is not documented
      videoUrl: null,
    }));
  }

  async updateCreatorCommission(
    creds: ShopCredentials,
    args: { externalCollaborationId: string; creatorExternalId: string; commissionBps: number },
  ): Promise<void> {
    // TODO(api-access): commission is set per product for the whole target collaboration. Raising it for ONE
    // creator probably means removing them and creating a dedicated target collaboration. To validate.
    await this.request({
      method: "PUT",
      path: `/affiliate_seller/202409/target_collaborations/${encodeURIComponent(args.externalCollaborationId)}`,
      creds,
      body: { creator_user_ids: [args.creatorExternalId], target_commission_rate: args.commissionBps },
    });
  }

  async sendCreatorMessage(creds: ShopCredentials, creatorExternalId: string, text: string): Promise<void> {
    if (!this.capabilities.messaging) throw new UnsupportedCapabilityError("messaging");
    // TODO(api-access): Affiliate IM (202412) — confirm availability in FR and message payload format.
    const conv = await this.request<{ conversation_id?: string }>({
      method: "POST",
      path: "/affiliate_seller/202412/conversations",
      creds,
      body: { creator_user_id: creatorExternalId },
    });
    if (!conv.conversation_id) throw new TikTokApiError("No conversation id returned", "no_conversation");
    await this.request({
      method: "POST",
      path: `/affiliate_seller/202412/conversations/${encodeURIComponent(conv.conversation_id)}/messages`,
      creds,
      body: { msg_type: "TEXT", content: JSON.stringify({ content: text }) },
    });
  }

  async generateAffiliateLink(creds: ShopCredentials, productExternalId: string): Promise<string> {
    const data = await this.request<{ product_promotion_link?: string }>({
      method: "POST",
      path: `/affiliate_seller/202405/products/${encodeURIComponent(productExternalId)}/promotion_link/generate`,
      creds,
    });
    if (!data.product_promotion_link) throw new TikTokApiError("No promotion link returned", "no_link");
    return data.product_promotion_link;
  }

  async searchAffiliateOrders(
    creds: ShopCredentials,
    opts: { since: Date; until?: Date; cursor?: string | null; pageSize?: number },
  ): Promise<Page<AffiliateOrderDTO>> {
    // No affiliate-order webhook is documented: we poll. TODO(api-access): confirm filter + field names.
    const data = await this.request<{ orders?: Json[]; next_page_token?: string }>({
      method: "POST",
      path: "/affiliate_seller/202405/orders/search",
      creds,
      query: { page_size: String(opts.pageSize ?? 50), ...(opts.cursor ? { page_token: opts.cursor } : {}) },
      body: {
        create_time_ge: Math.floor(opts.since.getTime() / 1000),
        create_time_lt: opts.until ? Math.floor(opts.until.getTime() / 1000) : undefined,
      },
    });
    return { items: (data.orders ?? []).flatMap(mapOrders), nextCursor: data.next_page_token || null };
  }

  // ─── Transport ────────────────────────────────────────────────────────────

  private async fetchAuth(url: URL): Promise<Json> {
    const res = await fetch(url, { method: "GET" });
    const json = (await res.json()) as TikTokEnvelope<Json>;
    if (json.code !== 0 || !json.data) throw new TikTokApiError(json.message, json.code, res.status);
    return json.data;
  }

  /** Signed, rate-limited request with retries (exponential backoff + jitter on 429/5xx/retryable codes). */
  private async request<T>(args: {
    method: "GET" | "POST" | "PUT" | "DELETE";
    path: string;
    creds: ShopCredentials;
    query?: Record<string, string>;
    body?: Json;
    withShopCipher?: boolean;
  }): Promise<T> {
    const e = env();
    const bucketKey = `tiktok:${this.appKey}:${args.creds.externalShopId || "app"}`;
    const bodyStr = args.body ? JSON.stringify(stripUndefined(args.body)) : undefined;

    for (let attempt = 1; ; attempt++) {
      await acquireToken(bucketKey, { ratePerSec: e.TIKTOK_RATE_LIMIT_RPS, capacity: e.TIKTOK_RATE_LIMIT_BURST });
      const query: Record<string, string> = {
        app_key: this.appKey,
        timestamp: String(Math.floor(Date.now() / 1000)),
        ...(args.withShopCipher !== false && args.creds.shopCipher ? { shop_cipher: args.creds.shopCipher } : {}),
        ...(args.query ?? {}),
      };
      query.sign = signRequest({ path: args.path, query, body: bodyStr, appSecret: this.appSecret });
      const url = `${e.TIKTOK_API_BASE_URL}${args.path}?${new URLSearchParams(query).toString()}`;

      let status = 0;
      try {
        const res = await fetch(url, {
          method: args.method,
          headers: { "content-type": "application/json", "x-tts-access-token": args.creds.accessToken ?? "" },
          body: bodyStr,
        });
        status = res.status;
        const json = (await res.json().catch(() => ({ code: -1, message: `HTTP ${res.status}` }))) as TikTokEnvelope<T>;
        if (res.ok && json.code === 0) return (json.data ?? ({} as T)) as T;
        const retryable = res.status === 429 || res.status >= 500 || RETRYABLE_CODES.has(json.code);
        throw new TikTokApiError(json.message || `HTTP ${res.status}`, json.code, res.status, retryable);
      } catch (err) {
        const retryable = err instanceof TikTokApiError ? err.retryable : true; // network errors are retryable
        if (!retryable || attempt >= MAX_ATTEMPTS) throw err;
        const backoff = Math.min(30_000, 500 * 2 ** (attempt - 1)) + Math.random() * 250;
        logger.warn(`TikTok ${args.path} failed (attempt ${attempt}, HTTP ${status}), retrying in ${Math.round(backoff)} ms`);
        await sleep(backoff);
      }
    }
  }
}

// ─── Mappers (TODO(api-access): field names to verify against real payloads) ──

function stripUndefined(o: Json): Json {
  return JSON.parse(JSON.stringify(o)) as Json;
}

function tsToDate(v: unknown): Date | null {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? new Date(n * 1000) : null;
}

function toTokens(d: Json): OAuthTokens {
  return {
    accessToken: String(d.access_token),
    refreshToken: String(d.refresh_token),
    accessTokenExpiresAt: tsToDate(d.access_token_expire_in) ?? new Date(Date.now() + 7 * 86_400_000),
    refreshTokenExpiresAt: tsToDate(d.refresh_token_expire_in) ?? new Date(Date.now() + 365 * 86_400_000),
  };
}

function cents(v: unknown): number {
  if (v && typeof v === "object" && "amount" in v) return Math.round(Number((v as { amount: unknown }).amount) * 100);
  return Math.round(Number(v ?? 0) * 100);
}

function mapProduct(p: Json): TikTokProduct {
  const skus = (p.skus as Json[] | undefined) ?? [];
  const firstSku = skus[0] ?? {};
  return {
    externalId: String(p.id),
    title: String(p.title ?? ""),
    description: null,
    category: "Beauté & soins", // TODO(api-access): map category_chains to our French categories
    priceCents: cents((firstSku.price as Json | undefined)?.sale_price ?? 0),
    currency: "EUR",
    imageUrl: null,
    stock: Number(((firstSku.inventory as Json[] | undefined)?.[0] as Json | undefined)?.quantity ?? 0),
    status: p.status === "ACTIVATE" ? "live" : "draft",
  };
}

function mapCreator(c: Json): TikTokCreator {
  return {
    externalId: String(c.creator_user_id ?? c.id),
    handle: String(c.username ?? c.handle ?? ""),
    displayName: String(c.nickname ?? c.username ?? ""),
    avatarUrl: (c.avatar as Json | undefined)?.url ? String((c.avatar as Json).url) : null,
    bio: c.bio ? String(c.bio) : null,
    followerCount: Number(c.follower_count ?? 0),
    categories: [], // TODO(api-access): map category ids
    keywords: [],
    gmv30dCents: cents(c.gmv),
    unitsSold30d: Number(c.units_sold ?? 0),
    avgViews: Number(c.avg_ec_video_view_count ?? 0),
    engagementRate: Number(c.ec_video_engagement_rate ?? 0),
    videosPerWeek: 0,
    audience: null, // TODO(api-access): audience demographics fields (aggregated only — GDPR)
  };
}

function mapInvitationStatus(s: string): CollaborationProgress["status"] {
  const v = s.toUpperCase();
  if (v.includes("ACCEPT") || v === "APPROVED") return "accepted";
  if (v.includes("REJECT") || v.includes("DECLIN")) return "declined";
  if (v.includes("EXPIR")) return "expired";
  return "pending";
}

function mapOrders(o: Json): AffiliateOrderDTO[] {
  const lines = (o.skus as Json[] | undefined) ?? (o.line_items as Json[] | undefined) ?? [];
  return lines.map((l, i) => ({
    externalOrderId: `${String(o.id)}:${i}`,
    creatorExternalId: String(l.creator_user_id ?? o.creator_user_id ?? ""),
    productExternalId: String(l.product_id ?? ""),
    quantity: Number(l.quantity ?? 1),
    gmvCents: cents(l.price),
    commissionCents: cents(l.estimated_paid_commission ?? l.actual_paid_commission),
    status: String(o.status ?? "").includes("CANCEL") ? "cancelled" : "completed",
    orderedAt: tsToDate(o.create_time) ?? new Date(),
  }));
}
