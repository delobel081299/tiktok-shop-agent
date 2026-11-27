import { AppFrame } from "@/components/app-frame";
import { listMyOrganizations, requireOrg, requireUser } from "@/server/auth/context";
import { getActiveShop } from "@/server/services/shops";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireUser();
  const ctx = await requireOrg();
  const [orgs, shop] = await Promise.all([listMyOrganizations(session.user.id), getActiveShop(ctx)]);
  return (
    <AppFrame
      orgId={ctx.orgId}
      orgName={ctx.orgName}
      role={ctx.role}
      user={{ name: session.user.name, email: session.user.email, image: session.user.image }}
      orgs={orgs.map((o) => ({ id: o.id, name: o.name, role: o.role }))}
      shop={shop ? { name: shop.shopName, provider: shop.provider } : null}
    >
      {children}
    </AppFrame>
  );
}
