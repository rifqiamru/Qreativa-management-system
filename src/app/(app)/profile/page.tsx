import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/states";
import { requirePage } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ProfileForm } from "@/features/auth/components/profile-form";

export const metadata: Metadata = { title: "Profil saya" };

export default async function ProfilePage() {
  const session = await requirePage();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("profiles").select("full_name, phone, job_title").eq("id", session.userId).single();
  return (
    <>
      <PageHeader title="Profil saya" description={`Role: ${session.isOwner ? "Owner" : session.roles.map((r) => r.name).join(", ")}`} />
      <ProfileForm email={session.email} defaults={{ fullName: data?.full_name ?? "", phone: data?.phone ?? "", jobTitle: data?.job_title ?? "" }} />
    </>
  );
}
