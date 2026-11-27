/**
 * The ONLY contract between ShopAgent and TikTok Shop.
 * Every call to TikTok goes through an implementation of `TikTokShopClient`:
 *   - MockTikTokShopClient     (src/server/tiktok/mock)    — default, fake French creators
 *   - PartnerApiTikTokShopClient (src/server/tiktok/partner) — TikTok Shop Partner Center Open API
 * Never scrape, automate a browser or bypass the official APIs.
 */

export type TikTokProvider = "mock" | "partner";

export interface ShopCredentials {
  externalShopId: string;
  shopCipher: string | null;
  accessToken: string | null;
}

export interface OAuthTokens {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: Date;
  refreshTokenExpiresAt: Date;
}

export interface TikTokShopInfo {
  externalShopId: string;
  name: string;
  region: string;
  cipher: string | null;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
  total?: number;
}

export interface TikTokProduct {
  externalId: string;
  title: string;
  description: string | null;
  category: string;
  priceCents: number;
  currency: string;
  imageUrl: string | null;
  stock: number;
  status: "live" | "draft" | "suspended";
  targetAudience?: { gender?: "female" | "male" | "mixed"; ageRange?: string };
}

export interface CreatorSearchFilters {
  categories?: string[];
  keywords?: string;
  minGmvCents?: number;
  maxGmvCents?: number;
  minFollowers?: number;
  maxFollowers?: number;
  audienceGender?: "female" | "male";
  minFranceShare?: number;
  cursor?: string | null;
  pageSize?: number;
}

/** Public creator data as exposed by the API. GDPR: we never store more than this. */
export interface TikTokCreator {
  externalId: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  followerCount: number;
  categories: string[];
  keywords: string[];
  gmv30dCents: number;
  unitsSold30d: number;
  avgViews: number;
  engagementRate: number;
  videosPerWeek: number;
  audience: { femaleShare: number; ageBuckets: Record<string, number>; franceShare: number } | null;
}

export interface TargetCollaborationInput {
  name: string;
  message: string;
  /** Per-creator personalised messages (falls back to `message`). */
  messagesByCreator?: Record<string, string>;
  endsAt: Date | null;
  products: { externalProductId: string; commissionBps: number }[];
  creatorExternalIds: string[];
  offerFreeSample: boolean;
}

export interface TargetCollaborationResult {
  externalCollaborationId: string;
  invitations: { creatorExternalId: string; externalInvitationId: string }[];
  /** Creators that could not be invited (conflict, quota…) */
  rejected: { creatorExternalId: string; reason: string }[];
}

export type InvitationStatus = "pending" | "accepted" | "declined" | "expired";

export interface CollaborationProgress {
  creatorExternalId: string;
  status: InvitationStatus;
  respondedAt: Date | null;
  sampleShippedAt: Date | null;
  videoPostedAt: Date | null;
  videoUrl: string | null;
}

export interface AffiliateOrderDTO {
  externalOrderId: string;
  creatorExternalId: string;
  productExternalId: string;
  quantity: number;
  gmvCents: number;
  commissionCents: number;
  status: "pending" | "completed" | "cancelled";
  orderedAt: Date;
}

export interface ClientCapabilities {
  /** Seller → creator direct messages (IM). Without it, follow-ups become tasks for the brand. */
  messaging: boolean;
  /** Sample shipment status exposed by the API. */
  sampleTracking: boolean;
  /** Creator videos linked to the collaboration exposed by the API. */
  contentTracking: boolean;
}

export interface TikTokShopClient {
  readonly provider: TikTokProvider;
  readonly capabilities: ClientCapabilities;

  /** URL the brand is redirected to in order to authorize ShopAgent on its shop. */
  getAuthorizationUrl(state: string): string;
  exchangeAuthCode(code: string): Promise<{ tokens: OAuthTokens; shops: TikTokShopInfo[] }>;
  refreshTokens(refreshToken: string): Promise<OAuthTokens>;

  listProducts(creds: ShopCredentials, opts?: { cursor?: string | null; pageSize?: number }): Promise<Page<TikTokProduct>>;

  searchCreators(creds: ShopCredentials, filters: CreatorSearchFilters): Promise<Page<TikTokCreator>>;
  getCreator(creds: ShopCredentials, creatorExternalId: string): Promise<TikTokCreator | null>;

  createTargetCollaboration(creds: ShopCredentials, input: TargetCollaborationInput): Promise<TargetCollaborationResult>;
  getCollaborationProgress(creds: ShopCredentials, externalCollaborationId: string): Promise<CollaborationProgress[]>;

  /** Change the commission offered to one creator in an existing target collaboration. */
  updateCreatorCommission(
    creds: ShopCredentials,
    args: { externalCollaborationId: string; creatorExternalId: string; commissionBps: number },
  ): Promise<void>;

  /** Throws UnsupportedCapabilityError when `capabilities.messaging` is false. */
  sendCreatorMessage(creds: ShopCredentials, creatorExternalId: string, text: string): Promise<void>;

  generateAffiliateLink(creds: ShopCredentials, productExternalId: string): Promise<string>;
  searchAffiliateOrders(
    creds: ShopCredentials,
    opts: { since: Date; until?: Date; cursor?: string | null; pageSize?: number },
  ): Promise<Page<AffiliateOrderDTO>>;
}

export class TikTokApiError extends Error {
  constructor(
    message: string,
    public readonly code: string | number,
    public readonly status?: number,
    public readonly retryable = false,
  ) {
    super(message);
    this.name = "TikTokApiError";
  }
}

export class UnsupportedCapabilityError extends Error {
  constructor(public readonly capability: keyof ClientCapabilities) {
    super(`TikTok client does not support ${capability}`);
    this.name = "UnsupportedCapabilityError";
  }
}
