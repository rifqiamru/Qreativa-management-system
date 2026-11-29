import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { can, isPermission, type Access, type Permission } from "@/lib/permissions";
import { ActionError } from "@/lib/actions/errors";

const accessSchema = z.object({
  user_id: z.string(),
  full_name: z.string(),
  email: z.string(),
  is_active: z.boolean(),
  is_owner: z.boolean(),
  roles: z.array(z.object({ code: z.string(), name: z.string() })),
  permissions: z.array(z.string()),
});

export interface Session extends Access {
  user: User;
  userId: string;
  fullName: string;
  email: string;
  roles: { code: string; name: string }[];
}

/** Verified user (validates the JWT with Supabase Auth on every request). */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user;
});

/** Current user + roles + permissions, read from the database (never from the client). */
export const getSession = cache(async (): Promise<Session | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("my_access");
  if (error) throw error;
  const parsed = accessSchema.safeParse(data);
  if (!parsed.success) return null;
  const a = parsed.data;
  return {
    user,
    userId: a.user_id,
    fullName: a.full_name || a.email,
    email: a.email,
    isOwner: a.is_owner,
    isActive: a.is_active,
    roles: a.roles,
    permissions: new Set(a.permissions.filter(isPermission)),
  };
});

export function hasAnyAccess(session: Session): boolean {
  return session.isActive && (session.isOwner || session.permissions.size > 0);
}

/** For pages: redirects instead of throwing. */
export async function requirePage(permission?: Permission | Permission[]): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!hasAnyAccess(session)) redirect("/pending");
  const needed = permission === undefined ? [] : Array.isArray(permission) ? permission : [permission];
  if (needed.length > 0 && !needed.some((p) => can(session, p))) redirect("/forbidden");
  return session;
}

/** For Server Actions / Route Handlers: throws an ActionError (401/403). */
export async function requireAction(permission?: Permission): Promise<Session> {
  const session = await getSession();
  if (!session) throw new ActionError("Sesi berakhir. Silakan login kembali.", "unauthenticated");
  if (!hasAnyAccess(session)) throw new ActionError("Akun Anda belum aktif atau belum memiliki role.", "forbidden");
  if (permission && !can(session, permission)) throw new ActionError("Anda tidak memiliki izin untuk tindakan ini.", "forbidden");
  return session;
}
