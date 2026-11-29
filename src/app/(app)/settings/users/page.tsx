import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/states";
import { requirePage } from "@/lib/auth/session";
import { check } from "@/lib/actions/result";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { UsersManager } from "@/features/settings/components/users-manager";

export const metadata: Metadata = { title: "Users & Roles" };

export default async function UsersPage() {
  await requirePage("users.manage");
  const supabase = await createSupabaseServerClient();
  const [profiles, roles, userRoles] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, job_title, is_active, created_at").order("is_active", { ascending: false }).order("full_name"),
    supabase.from("roles").select("id, code, name, description").order("sort_order"),
    supabase.from("user_roles").select("user_id, role_id"),
  ]);
  const byUser = new Map<string, string[]>();
  for (const ur of check(userRoles)) byUser.set(ur.user_id, [...(byUser.get(ur.user_id) ?? []), ur.role_id]);
  return (
    <>
      <PageHeader title="Users & Roles" description="Undang karyawan, atur role, dan nonaktifkan akses. Pengguna tanpa role tidak dapat mengakses data." />
      <UsersManager
        roles={check(roles)}
        users={check(profiles).map((p) => ({
          id: p.id, fullName: p.full_name || p.email, email: p.email, jobTitle: p.job_title, isActive: p.is_active, createdAt: p.created_at, roleIds: byUser.get(p.id) ?? [],
        }))}
      />
    </>
  );
}
