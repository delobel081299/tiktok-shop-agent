import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { requireOrg } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { listProducts } from "@/server/services/catalog";
import { getActiveShop } from "@/server/services/shops";
import { ShopView } from "./shop-view";

export const metadata: Metadata = { title: "Boutique" };

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ connectee?: string; erreur?: string; bienvenue?: string }> }) {
  const ctx = await requireOrg();
  const sp = await searchParams;
  const shop = await getActiveShop(ctx);
  const products = shop ? await listProducts(ctx) : [];
  return (
    <>
      <PageHeader title="Boutique TikTok Shop" description="Connectez votre boutique TikTok Shop France pour synchroniser votre catalogue, trouver des créateurs et suivre vos ventes affiliées." />
      <ShopView
        shop={
          shop
            ? {
                name: shop.shopName,
                provider: shop.provider,
                region: shop.region,
                lastSyncedAt: shop.lastSyncedAt?.toISOString() ?? null,
                connectedAt: shop.createdAt.toISOString(),
                lastError: shop.lastError,
              }
            : null
        }
        products={products.map((p) => ({ id: p.id, title: p.title, category: p.category, priceCents: p.priceCents, stock: p.stock, imageUrl: p.imageUrl, status: p.status }))}
        canManage={can(ctx.role, "shop", "connect")}
        flash={sp.connectee ? "connected" : sp.erreur ? sp.erreur : sp.bienvenue ? "welcome" : null}
      />
    </>
  );
}
