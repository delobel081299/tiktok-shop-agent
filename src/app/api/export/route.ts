import { NextResponse } from "next/server";
import { getOrgContext } from "@/server/auth/context";
import { exportOrganizationData } from "@/server/services/gdpr";
import { ForbiddenError } from "@/server/services/scope";

/** GDPR data export (JSON download). Owners and admins only. */
export async function GET() {
  const ctx = await getOrgContext();
  if (!ctx) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  try {
    const data = await exportOrganizationData(ctx);
    const name = `shopagent-export-${ctx.orgName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${new Date().toISOString().slice(0, 10)}.json`;
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="${name}"`, "cache-control": "no-store" },
    });
  } catch (err) {
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    throw err;
  }
}
