import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/states";
import { can } from "@/lib/permissions";
import { requirePage } from "@/lib/auth/session";
import { check } from "@/lib/actions/result";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PermissionMatrix } from "@/features/settings/components/permission-matrix";

export const metadata: Metadata = { title: "Permissions" };

export default async function PermissionsPage() {
  const session = await requirePage(["roles.manage", "users.manage"]);
  const supabase = await createSupabaseServerClient();
  const [roles, permissions, grants] = await Promise.all([
    supabase.from("roles").select("id, code, name").order("sort_order"),
    supabase.from("permissions").select("id, code, module, name, description").order("sort_order"),
    supabase.from("role_permissions").select("role_id, permission_id"),
  ]);
  return (
    <>
      <PageHeader
        title="Permissions"
        description="Matriks hak akses per role. Diperiksa di server dan di database (RLS). Owner selalu memiliki akses penuh."
      />
      <PermissionMatrix
        roles={check(roles)}
        permissions={check(permissions)}
        grants={check(grants).map((g) => `${g.role_id}:${g.permission_id}`)}
        canEdit={can(session, "roles.manage")}
      />
    </>
  );
}
