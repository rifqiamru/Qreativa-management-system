import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface UserOption {
  id: string;
  name: string;
}

/** Active users for "penanggung jawab" pickers. */
export async function getAssignableUsers(): Promise<UserOption[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("profiles").select("id, full_name, email").eq("is_active", true).order("full_name");
  return (data ?? []).map((p) => ({ id: p.id, name: p.full_name || p.email }));
}
