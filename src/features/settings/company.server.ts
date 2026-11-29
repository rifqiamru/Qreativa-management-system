import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseCompanyProfile, type CompanyProfile } from "./schemas";

export async function getCompanyProfile(): Promise<CompanyProfile> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("system_settings").select("value").eq("key", "company_profile").maybeSingle();
  return parseCompanyProfile(data?.value);
}
