import { relations, sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { organization, user } from "./auth";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

const orgId = () =>
  text("organization_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" });

const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull();

const ts = (name: string) => timestamp(name, { withTimezone: true });

// ─── Enums ──────────────────────────────────────────────────────────────────

export const shopProviderEnum = pgEnum("shop_provider", ["mock", "partner"]);
export const shopStatusEnum = pgEnum("shop_status", ["active", "expired", "revoked", "error"]);
export const campaignStatusEnum = pgEnum("campaign_status", [
  "draft", // being built
  "review", // AI messages generated, waiting for brand validation
  "sending", // invitations being sent
  "active", // sent, pipeline running
  "completed",
  "archived",
]);
export const pipelineStageEnum = pgEnum("pipeline_stage", [
  "draft",
  "invited",
  "accepted",
  "sample_sent",
  "video_posted",
  "generating_sales",
  "declined",
  "expired",
  "stopped",
]);
export const messageStatusEnum = pgEnum("message_status", ["pending", "draft", "approved", "rejected", "sent"]);
export const scoreSourceEnum = pgEnum("score_source", ["ai", "heuristic"]);
export const recommendationKindEnum = pgEnum("recommendation_kind", ["raise_commission", "follow_up", "stop"]);
export const recommendationStatusEnum = pgEnum("recommendation_status", ["open", "applied", "dismissed"]);
export const aiBatchStatusEnum = pgEnum("ai_batch_status", ["submitted", "processing", "ended", "failed"]);

// ─── Organization settings (+ Stripe placeholder) ───────────────────────────

export const organizationSettings = pgTable("organization_settings", {
  organizationId: text("organization_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),
  brandVoice: text("brand_voice"),
  brandDescription: text("brand_description"),
  defaultCommissionBps: integer("default_commission_bps").default(1500).notNull(),
  weeklyReportEnabled: boolean("weekly_report_enabled").default(true).notNull(),
  // Billing placeholder — Stripe integration comes later (see src/server/billing).
  plan: text("plan").default("trial").notNull(),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  trialEndsAt: ts("trial_ends_at"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// ─── Shop connection ────────────────────────────────────────────────────────

export const shopConnection = pgTable(
  "shop_connection",
  {
    id: id(),
    organizationId: orgId(),
    provider: shopProviderEnum("provider").notNull(),
    externalShopId: text("external_shop_id").notNull(),
    shopName: text("shop_name").notNull(),
    region: text("region").default("FR").notNull(),
    shopCipher: text("shop_cipher"),
    // AES-256-GCM encrypted (see src/server/crypto.ts)
    accessTokenEnc: text("access_token_enc"),
    refreshTokenEnc: text("refresh_token_enc"),
    accessTokenExpiresAt: ts("access_token_expires_at"),
    refreshTokenExpiresAt: ts("refresh_token_expires_at"),
    status: shopStatusEnum("status").default("active").notNull(),
    lastSyncedAt: ts("last_synced_at"),
    lastError: text("last_error"),
    connectedByUserId: text("connected_by_user_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("shop_connection_org_shop_uq").on(t.organizationId, t.externalShopId)],
);

// ─── Catalog ────────────────────────────────────────────────────────────────

export const product = pgTable(
  "product",
  {
    id: id(),
    organizationId: orgId(),
    shopConnectionId: text("shop_connection_id")
      .notNull()
      .references(() => shopConnection.id, { onDelete: "cascade" }),
    externalId: text("external_id").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    category: text("category").notNull(),
    priceCents: integer("price_cents").notNull(),
    currency: text("currency").default("EUR").notNull(),
    imageUrl: text("image_url"),
    stock: integer("stock").default(0).notNull(),
    status: text("status").default("live").notNull(),
    targetAudience: jsonb("target_audience").$type<{ gender?: "female" | "male" | "mixed"; ageRange?: string }>(),
    syncedAt: ts("synced_at").defaultNow().notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("product_org_ext_uq").on(t.organizationId, t.externalId), index("product_org_idx").on(t.organizationId)],
);

// ─── Creators (public API data only — GDPR) ─────────────────────────────────

export type CreatorAudience = {
  /** Share of female audience 0..1 */
  femaleShare: number;
  /** Age bucket shares, e.g. { "18-24": 0.4 } */
  ageBuckets: Record<string, number>;
  /** Share of audience located in France 0..1 */
  franceShare: number;
};

export const creator = pgTable(
  "creator",
  {
    id: id(),
    organizationId: orgId(),
    externalId: text("external_id").notNull(),
    handle: text("handle").notNull(),
    displayName: text("display_name").notNull(),
    avatarUrl: text("avatar_url"),
    bio: text("bio"),
    followerCount: integer("follower_count").notNull(),
    categories: text("categories").array().default(sql`'{}'::text[]`).notNull(),
    keywords: text("keywords").array().default(sql`'{}'::text[]`).notNull(),
    gmv30dCents: bigint("gmv_30d_cents", { mode: "number" }).default(0).notNull(),
    unitsSold30d: integer("units_sold_30d").default(0).notNull(),
    avgViews: integer("avg_views").default(0).notNull(),
    engagementRate: doublePrecision("engagement_rate").default(0).notNull(),
    videosPerWeek: doublePrecision("videos_per_week").default(0).notNull(),
    audience: jsonb("audience").$type<CreatorAudience>(),
    lastFetchedAt: ts("last_fetched_at").defaultNow().notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("creator_org_ext_uq").on(t.organizationId, t.externalId),
    index("creator_org_gmv_idx").on(t.organizationId, t.gmv30dCents),
  ],
);

export const creatorScore = pgTable(
  "creator_score",
  {
    id: id(),
    organizationId: orgId(),
    creatorId: text("creator_id")
      .notNull()
      .references(() => creator.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    score: integer("score").notNull(),
    heuristicScore: integer("heuristic_score").notNull(),
    explanation: text("explanation").notNull(),
    strengths: text("strengths").array().default(sql`'{}'::text[]`).notNull(),
    risks: text("risks").array().default(sql`'{}'::text[]`).notNull(),
    source: scoreSourceEnum("source").notNull(),
    model: text("model"),
    scoredAt: ts("scored_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("creator_score_uq").on(t.organizationId, t.creatorId, t.productId),
    index("creator_score_product_idx").on(t.organizationId, t.productId, t.score),
  ],
);

// ─── Campaigns ──────────────────────────────────────────────────────────────

export const campaign = pgTable(
  "campaign",
  {
    id: id(),
    organizationId: orgId(),
    shopConnectionId: text("shop_connection_id").references(() => shopConnection.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    brief: text("brief"),
    tone: text("tone").default("chaleureux").notNull(),
    status: campaignStatusEnum("status").default("draft").notNull(),
    commissionBps: integer("commission_bps").notNull(),
    followUpAfterDays: integer("follow_up_after_days").default(3).notNull(),
    maxFollowUps: integer("max_follow_ups").default(2).notNull(),
    offerFreeSample: boolean("offer_free_sample").default(true).notNull(),
    endsAt: ts("ends_at"),
    externalCollaborationId: text("external_collaboration_id"),
    sentAt: ts("sent_at"),
    createdByUserId: text("created_by_user_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("campaign_org_idx").on(t.organizationId, t.status)],
);

export const campaignProduct = pgTable(
  "campaign_product",
  {
    organizationId: orgId(),
    campaignId: text("campaign_id")
      .notNull()
      .references(() => campaign.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    commissionBps: integer("commission_bps").notNull(),
  },
  (t) => [primaryKey({ columns: [t.campaignId, t.productId] })],
);

// ─── Pipeline ───────────────────────────────────────────────────────────────

export const collaboration = pgTable(
  "collaboration",
  {
    id: id(),
    organizationId: orgId(),
    campaignId: text("campaign_id")
      .notNull()
      .references(() => campaign.id, { onDelete: "cascade" }),
    creatorId: text("creator_id")
      .notNull()
      .references(() => creator.id, { onDelete: "cascade" }),
    stage: pipelineStageEnum("stage").default("draft").notNull(),
    message: text("message"),
    messageStatus: messageStatusEnum("message_status").default("pending").notNull(),
    commissionBps: integer("commission_bps").notNull(),
    score: integer("score"),
    externalInvitationId: text("external_invitation_id"),
    affiliateLink: text("affiliate_link"),
    invitedAt: ts("invited_at"),
    respondedAt: ts("responded_at"),
    sampleSentAt: ts("sample_sent_at"),
    videoPostedAt: ts("video_posted_at"),
    videoUrl: text("video_url"),
    firstSaleAt: ts("first_sale_at"),
    lastSaleAt: ts("last_sale_at"),
    stoppedAt: ts("stopped_at"),
    followUpCount: integer("follow_up_count").default(0).notNull(),
    lastFollowUpAt: ts("last_follow_up_at"),
    nextFollowUpAt: ts("next_follow_up_at"),
    gmvCents: bigint("gmv_cents", { mode: "number" }).default(0).notNull(),
    ordersCount: integer("orders_count").default(0).notNull(),
    commissionCents: bigint("commission_cents", { mode: "number" }).default(0).notNull(),
    notes: text("notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("collaboration_campaign_creator_uq").on(t.campaignId, t.creatorId),
    index("collaboration_org_stage_idx").on(t.organizationId, t.stage),
    index("collaboration_follow_up_idx").on(t.nextFollowUpAt),
  ],
);

export const collaborationEvent = pgTable(
  "collaboration_event",
  {
    id: id(),
    organizationId: orgId(),
    collaborationId: text("collaboration_id")
      .notNull()
      .references(() => collaboration.id, { onDelete: "cascade" }),
    type: text("type").$type<"stage_change" | "follow_up" | "message_sent" | "note" | "commission_change" | "brand_reminder">().notNull(),
    fromStage: pipelineStageEnum("from_stage"),
    toStage: pipelineStageEnum("to_stage"),
    payload: jsonb("payload").$type<Record<string, unknown>>(),
    actorUserId: text("actor_user_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("collaboration_event_collab_idx").on(t.collaborationId, t.createdAt)],
);

// ─── Affiliate orders ───────────────────────────────────────────────────────

export const affiliateOrder = pgTable(
  "affiliate_order",
  {
    id: id(),
    organizationId: orgId(),
    externalOrderId: text("external_order_id").notNull(),
    creatorId: text("creator_id").references(() => creator.id, { onDelete: "set null" }),
    productId: text("product_id").references(() => product.id, { onDelete: "set null" }),
    collaborationId: text("collaboration_id").references(() => collaboration.id, { onDelete: "set null" }),
    quantity: integer("quantity").default(1).notNull(),
    gmvCents: bigint("gmv_cents", { mode: "number" }).notNull(),
    commissionCents: bigint("commission_cents", { mode: "number" }).notNull(),
    status: text("status").default("completed").notNull(),
    orderedAt: ts("ordered_at").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("affiliate_order_org_ext_uq").on(t.organizationId, t.externalOrderId),
    index("affiliate_order_org_date_idx").on(t.organizationId, t.orderedAt),
  ],
);

// ─── Recommendations ────────────────────────────────────────────────────────

export const recommendation = pgTable(
  "recommendation",
  {
    id: id(),
    organizationId: orgId(),
    weekOf: date("week_of").notNull(),
    kind: recommendationKindEnum("kind").notNull(),
    collaborationId: text("collaboration_id").references(() => collaboration.id, { onDelete: "cascade" }),
    creatorId: text("creator_id").references(() => creator.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    rationale: text("rationale").notNull(),
    suggestedCommissionBps: integer("suggested_commission_bps"),
    priority: integer("priority").default(0).notNull(),
    status: recommendationStatusEnum("status").default("open").notNull(),
    source: scoreSourceEnum("source").notNull(),
    resolvedAt: ts("resolved_at"),
    resolvedByUserId: text("resolved_by_user_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    index("recommendation_org_week_idx").on(t.organizationId, t.weekOf),
    uniqueIndex("recommendation_uq").on(t.organizationId, t.weekOf, t.kind, t.collaborationId),
  ],
);

export const weeklyDigest = pgTable(
  "weekly_digest",
  {
    id: id(),
    organizationId: orgId(),
    weekOf: date("week_of").notNull(),
    summary: text("summary").notNull(),
    source: scoreSourceEnum("source").notNull(),
    emailedAt: ts("emailed_at"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("weekly_digest_uq").on(t.organizationId, t.weekOf)],
);

// ─── AI batches (Anthropic Message Batches API) ─────────────────────────────

export const aiBatch = pgTable(
  "ai_batch",
  {
    id: id(),
    organizationId: orgId(),
    kind: text("kind").$type<"scoring">().notNull(),
    anthropicBatchId: text("anthropic_batch_id").notNull(),
    status: aiBatchStatusEnum("status").default("submitted").notNull(),
    requestCount: integer("request_count").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>(),
    createdAt: createdAt(),
    completedAt: ts("completed_at"),
  },
  (t) => [index("ai_batch_status_idx").on(t.status)],
);

// ─── Technical tables ───────────────────────────────────────────────────────

/** Shared token bucket state for outbound API rate limiting (see src/server/tiktok/rate-limiter.ts). */
export const rateLimitBucket = pgTable("rate_limit_bucket", {
  key: text("key").primaryKey(),
  tokens: doublePrecision("tokens").notNull(),
  updatedAtMs: bigint("updated_at_ms", { mode: "number" }).notNull(),
});

/** Fake TikTok server state (mock client only). Keyed by external shop id, not by organization. */
export const mockTtInvitation = pgTable(
  "mock_tt_invitation",
  {
    id: text("id").primaryKey(),
    shopId: text("shop_id").notNull(),
    collaborationId: text("collaboration_id").notNull(),
    creatorId: text("creator_id").notNull(),
    productIds: text("product_ids").array().notNull(),
    commissionBps: integer("commission_bps").notNull(),
    message: text("message"),
    followUps: integer("follow_ups").default(0).notNull(),
    createdAtMs: bigint("created_at_ms", { mode: "number" }).notNull(),
  },
  (t) => [index("mock_tt_invitation_shop_idx").on(t.shopId)],
);

export const mockTtClock = pgTable("mock_tt_clock", {
  shopId: text("shop_id").primaryKey(),
  offsetMs: bigint("offset_ms", { mode: "number" }).default(0).notNull(),
  epochMs: bigint("epoch_ms", { mode: "number" }).notNull(),
});

// ─── Relations ──────────────────────────────────────────────────────────────

export const campaignRelations = relations(campaign, ({ many }) => ({
  products: many(campaignProduct),
  collaborations: many(collaboration),
}));

export const campaignProductRelations = relations(campaignProduct, ({ one }) => ({
  campaign: one(campaign, { fields: [campaignProduct.campaignId], references: [campaign.id] }),
  product: one(product, { fields: [campaignProduct.productId], references: [product.id] }),
}));

export const collaborationRelations = relations(collaboration, ({ one, many }) => ({
  campaign: one(campaign, { fields: [collaboration.campaignId], references: [campaign.id] }),
  creator: one(creator, { fields: [collaboration.creatorId], references: [creator.id] }),
  events: many(collaborationEvent),
}));

export const collaborationEventRelations = relations(collaborationEvent, ({ one }) => ({
  collaboration: one(collaboration, { fields: [collaborationEvent.collaborationId], references: [collaboration.id] }),
}));

export const creatorRelations = relations(creator, ({ many }) => ({
  scores: many(creatorScore),
  collaborations: many(collaboration),
}));

export const creatorScoreRelations = relations(creatorScore, ({ one }) => ({
  creator: one(creator, { fields: [creatorScore.creatorId], references: [creator.id] }),
  product: one(product, { fields: [creatorScore.productId], references: [product.id] }),
}));
