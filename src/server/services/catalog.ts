import { asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { product } from "@/server/db/schema";
import { orgWhere, type OrgScope } from "./scope";
import { markShopSynced, shopSession } from "./shops";

export type Product = typeof product.$inferSelect;

/** Pulls the full product catalog from TikTok and upserts it. */
export async function syncCatalog(scope: OrgScope): Promise<{ count: number }> {
  const { shop, client, creds } = await shopSession(scope);
  let cursor: string | null = null;
  let count = 0;
  do {
    const page = await client.listProducts(creds, { cursor, pageSize: 50 });
    if (page.items.length) {
      await db
        .insert(product)
        .values(
          page.items.map((p) => ({
            organizationId: scope.orgId,
            shopConnectionId: shop.id,
            externalId: p.externalId,
            title: p.title,
            description: p.description,
            category: p.category,
            priceCents: p.priceCents,
            currency: p.currency,
            imageUrl: p.imageUrl,
            stock: p.stock,
            status: p.status,
            targetAudience: p.targetAudience ?? null,
            syncedAt: new Date(),
          })),
        )
        .onConflictDoUpdate({
          target: [product.organizationId, product.externalId],
          set: {
            shopConnectionId: sql`excluded.shop_connection_id`,
            title: sql`excluded.title`,
            description: sql`excluded.description`,
            category: sql`excluded.category`,
            priceCents: sql`excluded.price_cents`,
            imageUrl: sql`excluded.image_url`,
            stock: sql`excluded.stock`,
            status: sql`excluded.status`,
            targetAudience: sql`excluded.target_audience`,
            syncedAt: sql`excluded.synced_at`,
          },
        });
    }
    count += page.items.length;
    cursor = page.nextCursor;
  } while (cursor);
  await markShopSynced(scope, shop.id);
  return { count };
}

export async function listProducts(scope: OrgScope): Promise<Product[]> {
  return db.select().from(product).where(orgWhere(product, scope, eq(product.status, "live"))).orderBy(asc(product.title));
}

export async function getProductsByIds(scope: OrgScope, ids: string[]): Promise<Product[]> {
  if (ids.length === 0) return [];
  return db.select().from(product).where(orgWhere(product, scope, inArray(product.id, ids)));
}
