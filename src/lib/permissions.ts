/** Permission catalogue. Mirrors public.permissions (migration 0002); tested for parity. */
export const PERMISSIONS = [
  "dashboard.view",
  "customers.view",
  "customers.manage",
  "leads.view",
  "leads.manage",
  "products.view",
  "products.manage",
  "quotations.view",
  "quotations.manage",
  "quotations.approve",
  "orders.view",
  "orders.manage",
  "orders.status",
  "orders.cancel",
  "costs.view",
  "costs.manage",
  "payments.view",
  "payments.create",
  "payments.verify",
  "payments.refund",
  "activity.view",
  "users.manage",
  "roles.manage",
  "settings.manage",
  "numbering.manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value);
}

export interface Access {
  isOwner: boolean;
  isActive: boolean;
  permissions: ReadonlySet<Permission>;
}

export function can(access: Access | null | undefined, permission: Permission): boolean {
  if (!access || !access.isActive) return false;
  return access.isOwner || access.permissions.has(permission);
}

export function canAny(access: Access | null | undefined, permissions: readonly Permission[]): boolean {
  return permissions.some((p) => can(access, p));
}
