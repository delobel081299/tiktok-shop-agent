import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements, adminAc, ownerAc, memberAc } from "better-auth/plugins/organization/access";

/**
 * Role model:
 * - owner : everything, incl. deleting the brand and exporting its data
 * - admin : manage team, shop connection and campaigns
 * - member: work on campaigns and pipeline, cannot manage team or shop
 */
export const statement = {
  ...defaultStatements,
  shop: ["connect", "disconnect"],
  campaign: ["create", "send", "delete"],
  data: ["export", "delete"],
} as const;

export const ac = createAccessControl(statement);

export const roles = {
  owner: ac.newRole({
    ...ownerAc.statements,
    shop: ["connect", "disconnect"],
    campaign: ["create", "send", "delete"],
    data: ["export", "delete"],
  }),
  admin: ac.newRole({
    ...adminAc.statements,
    shop: ["connect", "disconnect"],
    campaign: ["create", "send", "delete"],
    data: ["export"],
  }),
  member: ac.newRole({
    ...memberAc.statements,
    campaign: ["create", "send"],
  }),
};

export type Role = keyof typeof roles;

/** Pure helper used by server actions (mirrors the statements above). */
export function can(role: string, resource: keyof typeof statement, action: string): boolean {
  const r = roles[role as Role];
  if (!r) return false;
  const allowed = (r.statements as Record<string, readonly string[] | undefined>)[resource];
  return Boolean(allowed?.includes(action));
}
