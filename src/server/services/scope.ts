import { and, eq, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { can, type Role } from "@/server/auth/permissions";

/**
 * Tenant scope. EVERY service function takes one and EVERY query on a tenant table goes through
 * `orgWhere()` (or sets organizationId on insert). See tests/org-isolation.test.ts.
 */
export interface OrgScope {
  orgId: string;
}

export interface OrgContext extends OrgScope {
  userId: string;
  role: Role;
  orgName: string;
  user: { name: string; email: string };
}

export class ForbiddenError extends Error {
  constructor(message = "Action non autorisée pour votre rôle.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export class NotFoundError extends Error {
  constructor(what = "Élément") {
    super(`${what} introuvable.`);
    this.name = "NotFoundError";
  }
}

/** User-facing business error (message is shown as-is in French). */
export class UserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserError";
  }
}

export function assertCan(ctx: OrgContext, resource: Parameters<typeof can>[1], action: string) {
  if (!can(ctx.role, resource, action)) throw new ForbiddenError();
}

/** `organization_id = scope.orgId AND ...conds` */
export function orgWhere(table: { organizationId: PgColumn }, scope: OrgScope, ...conds: (SQL | undefined)[]): SQL {
  return and(eq(table.organizationId, scope.orgId), ...conds)!;
}
